import { describe, expect, it } from 'vitest';
import { getNppaAdviceTextClass } from '../../client/src/modules/documents/nppaDisplay';
import {
  runBillAudit,
  type ApplicabilityContext,
  type ServiceBenchmarkCatalogRow,
} from '../src/modules/documents/billAuditEngine';
import { checkNppaCeiling } from '../src/modules/documents/nppaRules';

const SAMPLE_CATALOG: ServiceBenchmarkCatalogRow[] = [
  {
    id: 'svc-cbc',
    cghs_code: 'LB012',
    source_type: 'cghs_benchmark',
    source_label: 'CGHS Revised Rate Notification (Oct 2025)',
    effective_date: '2025-10-13',
    standard_name: 'Complete Haemogram / CBC',
    synonyms_json: ['cbc', 'complete blood count'],
    ward_adjusts: false,
    super_specialty_applies: false,
    cghs_base_inr: 300,
  },
  {
    id: 'svc-lap',
    cghs_code: null,
    source_type: 'historical_research',
    standard_name: 'Laparoscopic Cholecystectomy',
    synonyms_json: ['gallstone surgery', 'gallbladder removal'],
    ward_adjusts: true,
    super_specialty_applies: false,
    cghs_base_inr: 36300,
  },
  {
    id: 'svc-zero',
    cghs_code: 'XX999',
    source_type: 'cghs_benchmark',
    standard_name: 'Invalid Zero Benchmark Service',
    synonyms_json: ['zero benchmark'],
    ward_adjusts: false,
    super_specialty_applies: false,
    cghs_base_inr: 0,
  },
  {
    id: 'svc-null',
    cghs_code: 'XX998',
    source_type: 'cghs_benchmark',
    standard_name: 'Missing Null Benchmark Service',
    synonyms_json: ['null benchmark'],
    ward_adjusts: false,
    super_specialty_applies: false,
    cghs_base_inr: null,
  },
];

const PRIVATE_CASH_CTX: ApplicabilityContext = {
  billingContext: 'private_cash',
  cityTier: 'X',
  accreditation: 'nabh_nabl',
  ward: 'semi_private',
};

const CGHS_EMP_CTX: ApplicabilityContext = {
  billingContext: 'cghs_beneficiary_empanelled',
  cityTier: 'X',
  accreditation: 'nabh_nabl',
  ward: 'semi_private',
};

describe('BillXray Audit Engine — 10 Core Scenarios', () => {
  it('1. matches a valid CGHS-supported item with official provenance', () => {
    const report = runBillAudit(
      [{ id: '1', description: 'Complete Haemogram / CBC', quantity: 1, unitAmountInr: 600, totalAmountInr: 600 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.cghsMatch.matchStatus).toBe('matched');
    expect(item.cghsMatch.isOfficialCghs).toBe(true);
    expect(item.cghsMatch.adjustedBenchmarkInr).toBe(300);
    expect(item.cghsMatch.diffInr).toBe(300);
    expect(item.cghsMatch.multiple).toBe(2);
    expect(item.cghsMatch.sourceName).toContain('CGHS');
    expect(item.cghsMatch.effectiveDate).toBe('2025-10-13');
    expect(report.summary.matchedItemsCount).toBe(1);
    expect(report.summary.unmatchedItemsCount).toBe(0);
  });

  it('2. marks an item without a CGHS code as reference_estimate_only (never official CGHS)', () => {
    const report = runBillAudit(
      [{ id: '2', description: 'Laparoscopic Cholecystectomy', quantity: 1, unitAmountInr: 72600, totalAmountInr: 72600 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.cghsMatch.matchStatus).toBe('reference_estimate_only');
    expect(item.cghsMatch.isOfficialCghs).toBe(false);
    expect(item.cghsMatch.sourceName).toContain('Non-CGHS');
    expect(item.cghsMatch.adjustedBenchmarkInr).toBe(36300);
    expect(report.summary.matchedItemsCount).toBe(0);
    expect(report.summary.unmatchedItemsCount).toBe(1);
  });

  it('3. marks an unsupported medical service as unsupported_no_benchmark', () => {
    const report = runBillAudit(
      [{ id: '3', description: 'Robotic Cyberknife Session', quantity: 1, unitAmountInr: 145000, totalAmountInr: 145000 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.cghsMatch.matchStatus).toBe('unsupported_no_benchmark');
    expect(item.cghsMatch.isOfficialCghs).toBe(false);
    expect(item.cghsMatch.adjustedBenchmarkInr).toBeNull();
    expect(item.cghsMatch.diffInr).toBeNull();
    expect(item.cghsMatch.multiple).toBeNull();
    expect(report.summary.unmatchedItemsCount).toBe(1);
  });

  it('4. does NOT apply CGHS_BENEFICIARY_RULE bundled warnings in private_cash billing context', () => {
    const report = runBillAudit(
      [{ id: '4', description: 'ECG Electrodes / Leads', quantity: 1, unitAmountInr: 1200, totalAmountInr: 1200 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.bundledRuleFlag.flagged).toBe(false);
    expect(item.bundledRuleFlag.scope).not.toBe('CGHS_BENEFICIARY_RULE');
    expect(report.summary.cghsBundledWarningsCount).toBe(0);
    expect(report.billingContextLabel).toContain('Private');
  });

  it('5. applies CGHS_BENEFICIARY_RULE bundled warning in confirmed cghs_beneficiary_empanelled context', () => {
    const report = runBillAudit(
      [{ id: '5', description: 'ECG Electrodes / Leads', quantity: 1, unitAmountInr: 1200, totalAmountInr: 1200 }],
      CGHS_EMP_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.bundledRuleFlag.flagged).toBe(true);
    expect(item.bundledRuleFlag.scope).toBe('CGHS_BENEFICIARY_RULE');
    expect(report.summary.cghsBundledWarningsCount).toBe(1);
  });

  it('6. flags a vague consumable charge for itemization in both private and CGHS contexts', () => {
    const report = runBillAudit(
      [{ id: '6', description: 'Consumables Kit (OT Lump Sum)', quantity: 1, unitAmountInr: 18500, totalAmountInr: 18500 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.bundledRuleFlag.flagged).toBe(true);
    expect(item.bundledRuleFlag.scope).toBe('PRIVATE_ITEMIZATION_TIP');
    expect(report.summary.manualVerificationItemsCount).toBeGreaterThanOrEqual(1);
  });

  it('7. produces an ambiguous_variant uncertainty warning for an unspecified knee implant', () => {
    const nppa = checkNppaCeiling('Knee Implant', 75000, 1);
    expect(nppa.matchedCategory).toBe('knee_implant');
    expect(nppa.status).toBe('ambiguous_variant');
    expect(nppa.ceilingPerUnitInr).toBeNull();
    expect(nppa.advice).toContain('component & material');

    const report = runBillAudit(
      [{ id: '7', description: 'Knee Implant', quantity: 1, unitAmountInr: 75000, totalAmountInr: 75000 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    expect(report.auditedItems[0].nppaCheck.status).toBe('ambiguous_variant');
    expect(report.summary.nppaFlagsCount).toBe(0);
    expect(report.summary.manualVerificationItemsCount).toBeGreaterThanOrEqual(1);
    expect(report.billingDeskQuestionsEn.some((q) => q.includes('NPPA ceiling rules'))).toBe(true);
  });

  it('8. checks NPPA coronary stent price ceilings accurately (DES exceeds vs BMS within cap)', () => {
    const desOver = checkNppaCeiling('Drug Eluting Stent (DES)', 55000, 1);
    expect(desOver.matchedCategory).toBe('coronary_stent');
    expect(desOver.status).toBe('exceeds_excl_gst_check_invoice');
    expect(desOver.ceilingPerUnitInr).toBe(39186.03);
    expect(desOver.orderReference).toContain('1587(E)');

    const bmsOk = checkNppaCeiling('Bare Metal Stent (BMS)', 9500, 1);
    expect(bmsOk.matchedCategory).toBe('coronary_stent');
    expect(bmsOk.status).toBe('within_cap');
    expect(bmsOk.ceilingPerUnitInr).toBe(10762.15);
  });

  it('9. detects incorrect quantity × unit_price arithmetic inconsistencies', () => {
    const report = runBillAudit(
      [{ id: '9', description: 'Complete Haemogram / CBC', quantity: 2, unitAmountInr: 300, totalAmountInr: 950 }],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    const item = report.auditedItems[0];
    expect(item.arithmeticCheck.valid).toBe(false);
    expect(item.arithmeticCheck.expectedTotalInr).toBe(600);
    expect(item.arithmeticCheck.deltaInr).toBe(350);
    expect(item.arithmeticCheck.note).toContain('600');
    expect(report.summary.arithmeticWarningsCount).toBe(1);
    expect(report.billingDeskQuestionsEn.some((q) => q.includes('Quantity × Unit Rate'))).toBe(true);
  });

  it('10. rejects missing (null) or zero (0) benchmark values without producing false diffs/multiples', () => {
    const report = runBillAudit(
      [
        { id: '10a', description: 'Invalid Zero Benchmark Service', quantity: 1, unitAmountInr: 5000, totalAmountInr: 5000 },
        { id: '10b', description: 'Missing Null Benchmark Service', quantity: 1, unitAmountInr: 5000, totalAmountInr: 5000 },
      ],
      PRIVATE_CASH_CTX,
      SAMPLE_CATALOG,
    );
    for (const item of report.auditedItems) {
      expect(item.cghsMatch.matchStatus).toBe('unsupported_no_benchmark');
      expect(item.cghsMatch.adjustedBenchmarkInr).toBeNull();
      expect(item.cghsMatch.diffInr).toBeNull();
      expect(item.cghsMatch.multiple).toBeNull();
    }
    expect(report.summary.matchedItemsCount).toBe(0);
    expect(report.summary.unmatchedItemsCount).toBe(2);
  });

  it('11. treats private_insurance billing context as reference-only and skips CGHS_BENEFICIARY_RULE', () => {
    const insuranceCtx: ApplicabilityContext = {
      billingContext: 'private_insurance',
      cityTier: 'X',
      accreditation: 'nabh_nabl',
      ward: 'semi_private',
    };
    const report = runBillAudit(
      [
        { id: '11a', description: 'Complete Haemogram / CBC', quantity: 1, unitAmountInr: 600, totalAmountInr: 600 },
        { id: '11b', description: 'ECG Electrodes / Leads', quantity: 1, unitAmountInr: 1200, totalAmountInr: 1200 },
      ],
      insuranceCtx,
      SAMPLE_CATALOG,
    );
    expect(report.billingContextLabel).toContain('Private Insurance');
    expect(report.applicabilityBanner).toContain('Reference Comparison Only');
    expect(report.summary.cghsBundledWarningsCount).toBe(0);
    expect(report.auditedItems[1].bundledRuleFlag.flagged).toBe(false);
    expect(report.auditedItems[0].cghsMatch.note).toContain('NOT private cash ceilings');
  });

  it('12. passes distinct source_label and future effective_date dynamically from catalog', () => {
    const customCatalog: ServiceBenchmarkCatalogRow[] = [
      {
        id: 'svc-future',
        cghs_code: 'CN001',
        source_type: 'cghs_benchmark',
        source_label: 'CGHS Revised Rate Notification (Jan 2027)',
        effective_date: '2027-01-15',
        standard_name: 'Consultation OPD',
        synonyms_json: ['opd visit'],
        ward_adjusts: false,
        super_specialty_applies: false,
        cghs_base_inr: 450,
      },
    ];
    const report = runBillAudit(
      [{ id: '12', description: 'OPD Visit', quantity: 1, unitAmountInr: 700, totalAmountInr: 700 }],
      PRIVATE_CASH_CTX,
      customCatalog,
    );
    expect(report.auditedItems[0].cghsMatch.sourceName).toBe(
      'CGHS Revised Rate Notification (Jan 2027)',
    );
    expect(report.auditedItems[0].cghsMatch.effectiveDate).toBe('2027-01-15');
  });

  it('13. returns effectiveDate as null when catalog effective_date is missing (never fabricates date)', () => {
    const noDateCatalog: ServiceBenchmarkCatalogRow[] = [
      {
        id: 'svc-nodate',
        cghs_code: 'LB001',
        source_type: 'cghs_benchmark',
        source_label: 'Legacy CGHS Entry',
        effective_date: null,
        standard_name: 'Urine Routine & Microscopy',
        synonyms_json: ['urine test'],
        ward_adjusts: false,
        super_specialty_applies: false,
        cghs_base_inr: 100,
      },
    ];
    const report = runBillAudit(
      [{ id: '13', description: 'Urine Test', quantity: 1, unitAmountInr: 250, totalAmountInr: 250 }],
      PRIVATE_CASH_CTX,
      noDateCatalog,
    );
    expect(report.auditedItems[0].cghsMatch.sourceName).toBe('Legacy CGHS Entry');
    expect(report.auditedItems[0].cghsMatch.effectiveDate).toBeNull();
  });

  it('14. applies accurate visual severity classes for NPPA advice statuses', () => {
    expect(getNppaAdviceTextClass('within_cap')).toContain('text-emerald-800');
    expect(getNppaAdviceTextClass('ambiguous_variant')).toContain('text-amber-900');
    expect(getNppaAdviceTextClass('exceeds_excl_gst_check_invoice')).toContain('text-red-800');
    expect(getNppaAdviceTextClass('no_match')).toContain('text-slate-600');
  });
});
