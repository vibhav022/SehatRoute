import { describe, expect, it } from 'vitest';
import { calculateCghsBenchmark } from '../src/modules/costs/cghsRules';
import { predictCostRange } from '../src/modules/costs/mlPredictor';
import { simulateRoomRentDeduction } from '../src/modules/costs/roomRentSimulator';
import { runBillAudit } from '../src/modules/documents/billAuditEngine';
import { checkNppaCeiling } from '../src/modules/documents/nppaRules';
import { aggregateFacilityServicePrices } from '../src/modules/facilities/facilities.service';

describe('CGHS Provenance, NPPA Caps, Multi-Service Pricing & Simulator', () => {
  it('never labels uncoded services as official CGHS and gates CGHS bundled rules by context', () => {
    const catalog = [
      {
        id: 's-cbc',
        cghs_code: 'LB012',
        source_type: 'cghs_benchmark',
        standard_name: 'Complete Haemogram / CBC',
        synonyms_json: ['cbc'],
        ward_adjusts: false,
        super_specialty_applies: false,
        cghs_base_inr: 300,
      },
      {
        id: 's-lap',
        cghs_code: null,
        source_type: 'historical_research',
        standard_name: 'Laparoscopic Cholecystectomy',
        synonyms_json: ['gallstone surgery'],
        ward_adjusts: true,
        super_specialty_applies: false,
        cghs_base_inr: 36300,
      },
    ];

    const items = [
      { id: '1', description: 'Complete Haemogram / CBC', quantity: 1, unitAmountInr: 600, totalAmountInr: 600 },
      { id: '2', description: 'Laparoscopic Cholecystectomy', quantity: 1, unitAmountInr: 68000, totalAmountInr: 68000 },
      { id: '3', description: 'ECG Electrodes / Leads', quantity: 1, unitAmountInr: 1200, totalAmountInr: 1200 },
      { id: '4', description: 'Misc Admin Fee', quantity: 1, unitAmountInr: 2500, totalAmountInr: 2500 },
    ];

    // Private cash context -> ECG leads NOT flagged as CGHS_BENEFICIARY_RULE
    const privateAudit = runBillAudit(
      items,
      { billingContext: 'private_cash', cityTier: 'Y', accreditation: 'nabh_nabl', ward: 'semi_private' },
      catalog
    );
    expect(privateAudit.auditedItems[0].cghsMatch.matchStatus).toBe('matched');
    expect(privateAudit.auditedItems[0].cghsMatch.isOfficialCghs).toBe(true);
    expect(privateAudit.auditedItems[1].cghsMatch.matchStatus).toBe('reference_estimate_only');
    expect(privateAudit.auditedItems[1].cghsMatch.isOfficialCghs).toBe(false);
    expect(privateAudit.auditedItems[2].bundledRuleFlag.flagged).toBe(false);
    expect(privateAudit.auditedItems[3].cghsMatch.matchStatus).toBe('unsupported_no_benchmark');

    // Confirmed CGHS beneficiary context -> ECG leads flagged as CGHS_BENEFICIARY_RULE
    const cghsAudit = runBillAudit(
      items,
      {
        billingContext: 'cghs_beneficiary_empanelled',
        cityTier: 'Y',
        accreditation: 'nabh_nabl',
        ward: 'semi_private',
      },
      catalog
    );
    expect(cghsAudit.auditedItems[2].bundledRuleFlag.flagged).toBe(true);
    expect(cghsAudit.auditedItems[2].bundledRuleFlag.scope).toBe('CGHS_BENEFICIARY_RULE');
  });

  it('enforces NPPA legal caps for stents and knee implants', () => {
    const des = checkNppaCeiling('Drug Eluting Stent (DES)', 55000, 1);
    expect(des.status).toBe('exceeds_excl_gst_check_invoice');
    expect(des.ceilingPerUnitInr).toBe(39186.03);

    const knee = checkNppaCeiling('Knee Implant', 45000, 1);
    expect(knee.status).toBe('ambiguous_variant');
  });

  it('sums min/expected/max correctly for 1, 2, and 3+ services with conservative evidence level', () => {
    const s1 = {
      service_id: 'srv-1',
      standard_name: 'OPD',
      min_inr: 400,
      expected_inr: 500,
      max_inr: 600,
      evidence_level: 'high',
      price_status: 'approved',
      source_type: 'published_price',
      source_label: 'Tariff A',
    };
    const s2 = {
      service_id: 'srv-2',
      standard_name: 'CBC',
      min_inr: 250,
      expected_inr: 300,
      max_inr: 400,
      evidence_level: 'medium',
      price_status: 'approved',
      source_type: 'direct_quotation',
      source_label: 'Quote B',
    };
    const s3 = {
      service_id: 'srv-3',
      standard_name: 'USG',
      min_inr: 700,
      expected_inr: 900,
      max_inr: 1100,
      evidence_level: 'low',
      price_status: 'approved',
      source_type: 'demo_synthetic',
      source_label: 'Demo C',
    };

    const one = aggregateFacilityServicePrices([s1], ['srv-1']);
    expect(one.minInr).toBe(400);
    expect(one.maxInr).toBe(600);
    expect(one.status).toBe('available');
    expect(one.evidenceLevel).toBe('high');

    const two = aggregateFacilityServicePrices([s1, s2], ['srv-1', 'srv-2']);
    expect(two.minInr).toBe(650);
    expect(two.expectedInr).toBe(800);
    expect(two.maxInr).toBe(1000);
    expect(two.evidenceLevel).toBe('medium');
    expect(two.mixedSources).toBe(true);
    expect(two.servicePrices).toHaveLength(2);

    const threeWithMissing = aggregateFacilityServicePrices([s1, s2, s3], ['srv-1', 'srv-2', 'srv-3', 'srv-4']);
    expect(threeWithMissing.minInr).toBe(1350);
    expect(threeWithMissing.expectedInr).toBe(1700);
    expect(threeWithMissing.maxInr).toBe(2100);
    expect(threeWithMissing.status).toBe('partial');
    expect(threeWithMissing.missingCount).toBe(1);
    expect(threeWithMissing.evidenceLevel).toBe('low');
  });

  it('computes CGHS rules, ML spread, and room-rent simulator accurately', () => {
    const cghs = calculateCghsBenchmark({
      baseTierXNabhSemiPrivateInr: 36300,
      cityTier: 'Y',
      accreditation: 'non_nabh',
      ward: 'general',
      wardAdjusts: true,
      superSpecialtyApplies: false,
    });
    expect(cghs.adjustedBenchmarkInr).toBe(26381);

    const ml = predictCostRange({
      baseCghsInr: 36300,
      cityTier: 'Y',
      accreditation: 'nabh_nabl',
      ward: 'semi_private',
      wardAdjusts: true,
      isSecondaryProcedure: false,
      complexityTier: 0,
      category: 'surgery',
    });
    expect(ml.p10Inr).toBeLessThan(ml.p50Inr);
    expect(ml.p50Inr).toBeLessThan(ml.p90Inr);

    const sim = simulateRoomRentDeduction({
      sumInsuredInr: 500000,
      roomCapMode: 'percent',
      roomCapValue: 1,
      actualRoomTariffPerDay: 10000,
      stayDays: 3,
      associatedChargesInr: 100000,
      exemptChargesInr: 60000,
      nonPayablesInr: 0,
      copayPct: 0,
      hospitalUsesFlatPricing: false,
    });
    expect(sim.associatedProportionateCutInr).toBe(50000);
    expect(sim.exemptCutInr).toBe(0);
  });
});
