import {
  type AccreditationTier,
  calculateCghsBenchmark,
  type CityTier,
  type WardType,
} from '../costs/cghsRules';
import { checkNppaCeiling, type NppaCheckResult } from './nppaRules';

export type BillingContext =
  | 'cghs_beneficiary_empanelled'
  | 'private_cash'
  | 'private_insurance'
  | 'unsure';

export interface ApplicabilityContext {
  billingContext: BillingContext;
  cityTier: CityTier;
  accreditation: AccreditationTier;
  ward: WardType;
}

export interface BillLineItemInput {
  id: string;
  description: string;
  category?: string;
  quantity: number;
  unitAmountInr: number;
  totalAmountInr: number;
}

export interface ServiceBenchmarkCatalogRow {
  id: string;
  standard_name: string;
  standard_name_hi?: string | null;
  synonyms_json?: unknown;
  ward_adjusts: boolean;
  super_specialty_applies: boolean;
  cghs_base_inr: number | null;
}

export interface AuditedLineItem extends BillLineItemInput {
  bundledRuleFlag: {
    flagged: boolean;
    scope: 'CGHS_BENEFICIARY_RULE' | 'SEPARATELY_CHARGEABLE_PERSONAL' | null;
    reason: string | null;
  };
  nppaCheck: NppaCheckResult;
  cghsMatch: {
    matchStatus: 'matched' | 'unsupported_no_benchmark';
    matchedServiceName: string | null;
    confidence: number;
    adjustedBenchmarkInr: number | null;
    diffInr: number | null;
    multiple: number | null;
    comparisonBand:
      | 'at_or_below'
      | 'moderately_above'
      | 'significantly_above'
      | 'below_possible_unbundled'
      | null;
    note: string;
  };
}

export interface BillAuditReport {
  applicabilityContext: ApplicabilityContext;
  applicabilityBanner: string;
  summary: {
    totalQuotedInr: number;
    matchedBenchmarkSubtotalInr: number;
    matchedItemsCount: number;
    unmatchedItemsCount: number;
    nppaFlagsCount: number;
    cghsBundledWarningsCount: number;
  };
  auditedItems: AuditedLineItem[];
  billingDeskQuestionsEn: string[];
  billingDeskQuestionsHi: string[];
}

const BUNDLED_CGHS_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex: /\b(ecg leads?|ecg electrodes?|cardiac leads?)\b/i,
    reason: 'ECG leads/electrodes are typically bundled in CGHS package/ICU monitoring for CGHS beneficiaries.',
  },
  {
    regex: /\b(ventilator tubing|breathing circuit tubing)\b/i,
    reason: 'Ventilator tubing is bundled for CGHS beneficiaries under CGHS guidelines.',
  },
  {
    regex: /\b(consumables? kit|procedure kit|surgical kit lump)\b/i,
    reason: 'Vague lump-sum consumables/procedure kit line — CGHS prohibits unitemized kits; private patients should request itemized breakup.',
  },
  {
    regex: /\b(discharge summary|case sheet copy|scan film fee|report copy fee)\b/i,
    reason: 'Discharge summary / report / scan film copy fees are prohibited as separate charges for CGHS beneficiaries.',
  },
];

const PERSONAL_EXTRA_REGEX = /\b(toiletries|tv|television|attendant meal|dietary guest)\b/i;

const VAGUE_REJECT_REGEX = /\b(misc|miscellaneous|special nursing|room package|admin fee|sundry|other charges|consumables? kit)\b/i;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
}

function scoreServiceMatch(description: string, service: ServiceBenchmarkCatalogRow): number {
  if (VAGUE_REJECT_REGEX.test(description)) return 0;

  const descLower = description.toLowerCase();
  const nameLower = service.standard_name.toLowerCase();
  if (descLower.includes(nameLower) || nameLower.includes(descLower)) {
    return 0.95;
  }

  const synonyms = Array.isArray(service.synonyms_json)
    ? (service.synonyms_json as string[])
    : [];
  for (const syn of synonyms) {
    const synLower = String(syn).toLowerCase();
    if (synLower.length >= 3 && descLower.includes(synLower)) {
      return 0.85;
    }
  }

  const descTokens = new Set(tokenize(description));
  const svcTokens = tokenize(service.standard_name);
  if (svcTokens.length === 0 || descTokens.size === 0) return 0;

  let overlap = 0;
  for (const t of svcTokens) {
    if (descTokens.has(t)) overlap += 1;
  }

  return overlap / Math.max(svcTokens.length, 2);
}

export function runBillAudit(
  items: BillLineItemInput[],
  context: ApplicabilityContext,
  catalog: ServiceBenchmarkCatalogRow[]
): BillAuditReport {
  let totalQuotedInr = 0;
  let matchedBenchmarkSubtotalInr = 0;
  let matchedItemsCount = 0;
  let unmatchedItemsCount = 0;
  let nppaFlagsCount = 0;
  let cghsBundledWarningsCount = 0;

  const auditedItems: AuditedLineItem[] = items.map((item) => {
    totalQuotedInr += item.totalAmountInr;

    // Step A: Bundled / Prohibited separate charge check
    let bundledRuleFlag: AuditedLineItem['bundledRuleFlag'] = {
      flagged: false,
      scope: null,
      reason: null,
    };

    if (PERSONAL_EXTRA_REGEX.test(item.description)) {
      bundledRuleFlag = {
        flagged: false,
        scope: 'SEPARATELY_CHARGEABLE_PERSONAL',
        reason: 'Personal non-medical item (separately chargeable).',
      };
    } else {
      const hit = BUNDLED_CGHS_PATTERNS.find((p) => p.regex.test(item.description));
      if (hit) {
        cghsBundledWarningsCount += 1;
        bundledRuleFlag = {
          flagged: true,
          scope: 'CGHS_BENEFICIARY_RULE',
          reason: hit.reason,
        };
      }
    }

    // Step B: NPPA Legal Cap Check
    const nppaCheck = checkNppaCeiling(item.description, item.unitAmountInr, item.quantity);
    if (
      nppaCheck.status === 'exceeds_excl_gst_check_invoice' ||
      nppaCheck.status === 'ambiguous_variant'
    ) {
      nppaFlagsCount += 1;
    }

    // Step C: Conservative CGHS Oct 2025 Benchmark Matcher
    let bestSvc: ServiceBenchmarkCatalogRow | null = null;
    let bestScore = 0;
    for (const svc of catalog) {
      if (svc.cghs_base_inr === null) continue;
      const sc = scoreServiceMatch(item.description, svc);
      if (sc > bestScore) {
        bestScore = sc;
        bestSvc = svc;
      }
    }

    if (!bestSvc || bestScore < 0.55 || bestSvc.cghs_base_inr === null) {
      unmatchedItemsCount += 1;
      return {
        ...item,
        bundledRuleFlag,
        nppaCheck,
        cghsMatch: {
          matchStatus: 'unsupported_no_benchmark',
          matchedServiceName: null,
          confidence: Math.round(bestScore * 100) / 100,
          adjustedBenchmarkInr: null,
          diffInr: null,
          multiple: null,
          comparisonBand: null,
          note: 'No matching CGHS benchmark — cannot compare.',
        },
      };
    }

    const cghsRes = calculateCghsBenchmark({
      baseTierXNabhSemiPrivateInr: bestSvc.cghs_base_inr,
      cityTier: context.cityTier,
      accreditation: context.accreditation,
      ward: context.ward,
      wardAdjusts: bestSvc.ward_adjusts,
      superSpecialtyApplies: bestSvc.super_specialty_applies,
      sessionRole: 'primary',
    });

    const benchInr = cghsRes.adjustedBenchmarkInr * Math.max(1, item.quantity);
    const diffInr = Math.round(item.totalAmountInr - benchInr);
    const multiple = Number((item.totalAmountInr / Math.max(1, benchInr)).toFixed(2));

    let comparisonBand: AuditedLineItem['cghsMatch']['comparisonBand'] = 'at_or_below';
    if (multiple < 0.6) {
      comparisonBand = 'below_possible_unbundled';
    } else if (multiple <= 1.0) {
      comparisonBand = 'at_or_below';
    } else if (multiple <= 1.5) {
      comparisonBand = 'moderately_above';
    } else {
      comparisonBand = 'significantly_above';
    }

    matchedItemsCount += 1;
    matchedBenchmarkSubtotalInr += benchInr;

    const note =
      diffInr > 0
        ? `₹${diffInr.toLocaleString('en-IN')} above CGHS Tier-${context.cityTier} reference (${multiple}×). CGHS rates apply to CGHS-empanelled claims, NOT private cash ceilings — ask the desk for inclusions/exclusions.`
        : comparisonBand === 'below_possible_unbundled'
        ? `Below CGHS reference (${multiple}×) — confirm if surgeon, OT, or room charges are billed separately.`
        : `At or below CGHS Tier-${context.cityTier} reference (${multiple}×).`;

    return {
      ...item,
      bundledRuleFlag,
      nppaCheck,
      cghsMatch: {
        matchStatus: 'matched',
        matchedServiceName: bestSvc.standard_name,
        confidence: Math.round(bestScore * 100) / 100,
        adjustedBenchmarkInr: benchInr,
        diffInr,
        multiple,
        comparisonBand,
        note,
      },
    };
  });

  // Step D: Billing Desk Questions
  const questionsEn: string[] = [
    'Please provide an itemized breakup showing room tariff, surgeon fee, OT charges, diagnostics, and consumables separately.',
  ];
  const questionsHi: string[] = [
    'कृपया कमरे का किराया, सर्जन शुल्क, ओटी चार्ज, जांच और कंज्यूमेबल्स का अलग-अलग विस्तृत विवरण (itemized breakup) दें।',
  ];

  if (nppaFlagsCount > 0) {
    questionsEn.push(
      'For stents/implants: please attach the manufacturer invoice, Brand/Model/Batch sticker, and pre-GST vs GST split under NPPA ceiling rules.'
    );
    questionsHi.push(
      'स्टेंट/इम्प्लांट के लिए कृपया निर्माता का बिल, ब्रांड/मॉडल/बैच स्टिकर और NPPA सीमा के अनुसार प्री-जीएसटी व जीएसटी विवरण दें।'
    );
  }
  if (cghsBundledWarningsCount > 0) {
    questionsEn.push(
      'Please clarify why vague kit charges or bundled items (e.g. ECG leads, tubing, discharge summary copy) are billed separately.'
    );
    questionsHi.push(
      'कृपया स्पष्ट करें कि अस्पष्ट किट शुल्क या बंडल्ड आइटम (जैसे ईसीजी लीड, ट्यूबिंग, डिस्चार्ज समरी) अलग से क्यों जोड़े गए हैं।'
    );
  }
  if (auditedItems.some((a) => a.cghsMatch.comparisonBand === 'significantly_above')) {
    questionsEn.push(
      'Which additional inclusions (ward upgrade, implants, extended ICU days) explain the difference vs standard package benchmarks?'
    );
    questionsHi.push(
      'सामान्य पैकेज बेंचमार्क की तुलना में अधिक शुल्क में कौन-सी अतिरिक्त सुविधाएं (वार्ड अपग्रेड, इम्प्लांट, अतिरिक्त आईसीयू दिन) शामिल हैं?'
    );
  }

  return {
    applicabilityContext: context,
    applicabilityBanner:
      context.billingContext === 'cghs_beneficiary_empanelled'
        ? 'CGHS Empanelled Claim Context: CGHS Oct 2025 package and bundled-item rules apply.'
        : 'Reference Comparison Only: CGHS Oct 2025 rates apply to CGHS-empanelled claims — NOT universal private cash ceilings. NPPA stent/implant caps apply by law across all hospitals.',
    summary: {
      totalQuotedInr: Math.round(totalQuotedInr),
      matchedBenchmarkSubtotalInr: Math.round(matchedBenchmarkSubtotalInr),
      matchedItemsCount,
      unmatchedItemsCount,
      nppaFlagsCount,
      cghsBundledWarningsCount,
    },
    auditedItems,
    billingDeskQuestionsEn: questionsEn,
    billingDeskQuestionsHi: questionsHi,
  };
}
