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
  cghs_code?: string | null;
  source_type?: string | null;
  source_label?: string | null;
  effective_date?: string | null;
  standard_name: string;
  standard_name_hi?: string | null;
  synonyms_json?: unknown;
  ward_adjusts: boolean;
  super_specialty_applies: boolean;
  cghs_base_inr: number | null;
}

export interface AuditedLineItem extends BillLineItemInput {
  arithmeticCheck: {
    valid: boolean;
    expectedTotalInr: number;
    deltaInr: number;
    note: string | null;
  };
  bundledRuleFlag: {
    flagged: boolean;
    scope: 'CGHS_BENEFICIARY_RULE' | 'PRIVATE_ITEMIZATION_TIP' | 'SEPARATELY_CHARGEABLE_PERSONAL' | null;
    reason: string | null;
  };
  nppaCheck: NppaCheckResult;
  cghsMatch: {
    matchStatus: 'matched' | 'reference_estimate_only' | 'unsupported_no_benchmark';
    isOfficialCghs: boolean;
    matchedServiceName: string | null;
    sourceName: string | null;
    effectiveDate: string | null;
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
  billingContextLabel: string;
  applicabilityBanner: string;
  summary: {
    totalQuotedInr: number;
    matchedBenchmarkSubtotalInr: number;
    matchedItemsCount: number;
    unmatchedItemsCount: number;
    manualVerificationItemsCount: number;
    arithmeticWarningsCount: number;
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
  let manualVerificationItemsCount = 0;
  let arithmeticWarningsCount = 0;
  let nppaFlagsCount = 0;
  let cghsBundledWarningsCount = 0;

  const auditedItems: AuditedLineItem[] = items.map((item) => {
    totalQuotedInr += item.totalAmountInr;

    // Step 0: Quantity × Unit Rate arithmetic validation
    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;
    const unitAmt = Number.isFinite(item.unitAmountInr) && item.unitAmountInr >= 0 ? item.unitAmountInr : 0;
    const expectedTotalInr = Math.round(qty * unitAmt * 100) / 100;
    const arithDelta = Math.round((item.totalAmountInr - expectedTotalInr) * 100) / 100;
    const arithValid = Math.abs(arithDelta) <= 1;
    if (!arithValid) {
      arithmeticWarningsCount += 1;
    }
    const arithmeticCheck: AuditedLineItem['arithmeticCheck'] = {
      valid: arithValid,
      expectedTotalInr,
      deltaInr: arithDelta,
      note: arithValid
        ? null
        : `Line total ₹${item.totalAmountInr.toLocaleString('en-IN')} differs from ${qty} × ₹${unitAmt.toLocaleString('en-IN')} (₹${expectedTotalInr.toLocaleString('en-IN')}) — verify arithmetic with billing desk.`,
    };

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
    } else if (context.billingContext === 'cghs_beneficiary_empanelled') {
      // Apply CGHS beneficiary-specific bundled-item warnings ONLY when CGHS context is confirmed
      const hit = BUNDLED_CGHS_PATTERNS.find((p) => p.regex.test(item.description));
      if (hit) {
        cghsBundledWarningsCount += 1;
        bundledRuleFlag = {
          flagged: true,
          scope: 'CGHS_BENEFICIARY_RULE',
          reason: hit.reason,
        };
      }
    } else if (/\b(consumables? kit|procedure kit|surgical kit lump)\b/i.test(item.description)) {
      bundledRuleFlag = {
        flagged: true,
        scope: 'PRIVATE_ITEMIZATION_TIP',
        reason:
          'Vague lump-sum kit line — request an itemized breakup of consumables from the billing desk.',
      };
    }

    // Step B: NPPA Legal Cap Check (count only confirmed above-cap items in nppaFlagsCount;
    // ambiguous variants go to manual verification instead of being flagged as legal violations)
    const nppaCheck = checkNppaCeiling(item.description, item.unitAmountInr, item.quantity);
    if (nppaCheck.status === 'exceeds_excl_gst_check_invoice') {
      nppaFlagsCount += 1;
    }

    // Step C: Conservative CGHS Oct 2025 Benchmark Matcher (reject 0, negative, or NaN benchmarks)
    let bestSvc: ServiceBenchmarkCatalogRow | null = null;
    let bestScore = 0;
    for (const svc of catalog) {
      if (svc.cghs_base_inr === null || !Number.isFinite(svc.cghs_base_inr) || svc.cghs_base_inr <= 0) {
        continue;
      }
      const sc = scoreServiceMatch(item.description, svc);
      if (sc > bestScore) {
        bestScore = sc;
        bestSvc = svc;
      }
    }

    if (!bestSvc || bestScore < 0.55 || bestSvc.cghs_base_inr === null || bestSvc.cghs_base_inr <= 0) {
      unmatchedItemsCount += 1;
      manualVerificationItemsCount += 1;
      return {
        ...item,
        arithmeticCheck,
        bundledRuleFlag,
        nppaCheck,
        cghsMatch: {
          matchStatus: 'unsupported_no_benchmark',
          isOfficialCghs: false,
          matchedServiceName: null,
          sourceName: null,
          effectiveDate: null,
          confidence: Math.round(bestScore * 100) / 100,
          adjustedBenchmarkInr: null,
          diffInr: null,
          multiple: null,
          comparisonBand: null,
          note: 'No matching CGHS benchmark — cannot compare.',
        },
      };
    }

    const isOfficialCghs = Boolean(
      bestSvc.cghs_code && (bestSvc.source_type === 'cghs_benchmark' || !bestSvc.source_type)
    );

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

    if (isOfficialCghs) {
      matchedItemsCount += 1;
      matchedBenchmarkSubtotalInr += benchInr;
    } else {
      unmatchedItemsCount += 1;
      manualVerificationItemsCount += 1;
    }

    if (
      isOfficialCghs &&
      (!arithValid ||
        bundledRuleFlag.flagged ||
        nppaCheck.status === 'exceeds_excl_gst_check_invoice' ||
        nppaCheck.status === 'ambiguous_variant')
    ) {
      manualVerificationItemsCount += 1;
    }

    const refLabel = isOfficialCghs
      ? `CGHS Tier-${context.cityTier} reference`
      : `Non-CGHS reference estimate`;

    const note =
      diffInr > 0
        ? `₹${diffInr.toLocaleString('en-IN')} above ${refLabel} (${multiple}×). ${
            isOfficialCghs
              ? 'CGHS rates apply to CGHS-empanelled claims, NOT private cash ceilings — ask the desk for inclusions/exclusions.'
              : 'No official CGHS code on file; shown as illustrative reference only.'
          }`
        : comparisonBand === 'below_possible_unbundled'
        ? `Below ${refLabel} (${multiple}×) — confirm if surgeon, OT, or room charges are billed separately.`
        : `At or below ${refLabel} (${multiple}×).`;

    const resolvedSourceName =
      bestSvc.source_label && bestSvc.source_label.trim().length > 0
        ? bestSvc.source_label.trim()
        : isOfficialCghs
        ? 'CGHS Benchmark (Source Label Unavailable)'
        : 'Reference Estimate (Non-CGHS Coded)';

    const rawEffective = bestSvc.effective_date?.trim() ?? '';
    const resolvedEffectiveDate = rawEffective.length >= 10 ? rawEffective.slice(0, 10) : null;

    return {
      ...item,
      arithmeticCheck,
      bundledRuleFlag,
      nppaCheck,
      cghsMatch: {
        matchStatus: isOfficialCghs ? 'matched' : 'reference_estimate_only',
        isOfficialCghs,
        matchedServiceName: bestSvc.standard_name,
        sourceName: resolvedSourceName,
        effectiveDate: resolvedEffectiveDate,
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

  if (arithmeticWarningsCount > 0) {
    questionsEn.push(
      'One or more line totals do not match Quantity × Unit Rate — please verify the arithmetic with the billing desk.'
    );
    questionsHi.push(
      'एक या अधिक पंक्तियों का कुल योग (Quantity × Unit Rate) मेल नहीं खा रहा है — कृपया बिलिंग डेस्क से गणना की पुष्टि करें।'
    );
  }
  if (
    nppaFlagsCount > 0 ||
    auditedItems.some((a) => a.nppaCheck.status === 'ambiguous_variant')
  ) {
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

  const billingContextLabels: Record<BillingContext, string> = {
    cghs_beneficiary_empanelled: 'CGHS Beneficiary (Empanelled HCO)',
    private_cash: 'Private Cash (Reference Comparison Only)',
    private_insurance: 'Private Insurance (Reference Comparison Only)',
    unsure: 'Billing Context Unsure (Reference Comparison Only)',
  };

  return {
    applicabilityContext: context,
    billingContextLabel: billingContextLabels[context.billingContext],
    applicabilityBanner:
      context.billingContext === 'cghs_beneficiary_empanelled'
        ? 'CGHS Empanelled Claim Context: CGHS Oct 2025 package and bundled-item rules apply.'
        : 'Reference Comparison Only: CGHS Oct 2025 rates apply to CGHS-empanelled claims — NOT universal private cash ceilings. NPPA stent/implant caps apply by law across all hospitals.',
    summary: {
      totalQuotedInr: Math.round(totalQuotedInr),
      matchedBenchmarkSubtotalInr: Math.round(matchedBenchmarkSubtotalInr),
      matchedItemsCount,
      unmatchedItemsCount,
      manualVerificationItemsCount,
      arithmeticWarningsCount,
      nppaFlagsCount,
      cghsBundledWarningsCount,
    },
    auditedItems,
    billingDeskQuestionsEn: questionsEn,
    billingDeskQuestionsHi: questionsHi,
  };
}
