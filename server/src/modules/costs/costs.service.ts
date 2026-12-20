import { z } from 'zod';
import { pool } from '../../config/db';
import { DatabaseUnavailableError } from '../facilities/facilities.service';
import { calculateCghsBenchmark, type SessionRole } from './cghsRules';
import { EstimateRequestSchema } from './costs.schema';
import { predictCostRange } from './mlPredictor';

export async function getBenchmarksService() {
  try {
    const res = await pool.query(`
      SELECT
        s.id, s.code, s.cghs_code, s.standard_name, s.standard_name_hi,
        s.category, s.specialty, s.ward_adjusts, s.super_specialty_applies, s.stay_days_cap,
        po.expected_inr AS cghs_base_inr,
        po.applicability_scope,
        ps.source_type, ps.source_label, ps.checked_date,
        (s.cghs_code IS NOT NULL AND ps.source_type = 'cghs_benchmark') AS is_official_cghs
      FROM services s
      LEFT JOIN price_observations po
        ON po.service_id = s.id AND po.facility_id IS NULL AND po.status = 'approved'
      LEFT JOIN price_sources ps ON ps.id = po.price_source_id
      ORDER BY s.category, s.standard_name
    `);
    return { benchmarks: res.rows };
  } catch {
    throw new DatabaseUnavailableError();
  }
}

export function applyTaxAndDiscount(subtotalInr: number, taxPct = 0, discountInr = 0): number {
  const safeSub = Number.isFinite(subtotalInr) && subtotalInr >= 0 ? subtotalInr : 0;
  const safeTax = Number.isFinite(taxPct) && taxPct >= 0 && taxPct <= 30 ? taxPct : 0;
  const safeDisc = Number.isFinite(discountInr) && discountInr >= 0 ? discountInr : 0;
  const withTax = safeSub * (1 + safeTax / 100);
  return Math.max(0, Math.round(withTax - safeDisc));
}

export async function estimateCostsService(input: z.infer<typeof EstimateRequestSchema>) {
  let servicesRes;
  try {
    servicesRes = await pool.query(
      `SELECT
         s.*,
         po.expected_inr AS cghs_base_inr,
         ps.checked_date AS cghs_checked_date,
         ps.source_type AS cghs_source_type,
         ps.source_label AS cghs_source_label
       FROM services s
       LEFT JOIN price_observations po
         ON po.service_id = s.id AND po.facility_id IS NULL AND po.status = 'approved'
       LEFT JOIN price_sources ps ON ps.id = po.price_source_id
       WHERE s.id = ANY($1::uuid[])`,
      [input.serviceIds]
    );
  } catch {
    throw new DatabaseUnavailableError();
  }

  // Optional facility details + facility prices
  let facilityInfo: Record<string, unknown> | null = null;
  const facilityPriceMap = new Map<string, Record<string, unknown>>();

  if (input.facilityId) {
    const facRes = await pool.query(
      `SELECT id, name, is_demo_synthetic, city_tier, accreditation
       FROM facilities WHERE id = $1 LIMIT 1`,
      [input.facilityId]
    );
    facilityInfo = facRes.rows[0] ?? null;

    const fpRes = await pool.query(
      `SELECT
         po.*, ps.source_type, ps.source_label, ps.checked_date
       FROM price_observations po
       JOIN price_sources ps ON ps.id = po.price_source_id
       WHERE po.facility_id = $1
         AND po.service_id = ANY($2::uuid[])
         AND po.status = 'approved'
       ORDER BY po.updated_at DESC`,
      [input.facilityId, input.serviceIds]
    );
    for (const r of fpRes.rows) {
      if (!facilityPriceMap.has(r.service_id as string)) {
        facilityPriceMap.set(r.service_id as string, r);
      }
    }
  }

  let knownBenchmarkSubtotal = 0;
  let facilityMinSum = 0;
  let facilityExpectedSum = 0;
  let facilityMaxSum = 0;
  let allFacilityPricesAvailable = Boolean(input.facilityId);
  let mlLowSum = 0;
  let mlExpectedSum = 0;
  let mlHighSum = 0;

  let procedureIndex = 0;

  const lineItems = input.serviceIds
    .map((sId, idx) => {
      const srv = servicesRes.rows.find((r) => r.id === sId);
      if (!srv) return null;

      const quantity = input.quantities?.[idx] ?? 1;
      const isProcedureOrSurgery = srv.category === 'procedure' || srv.category === 'surgery';
      let defaultRole: SessionRole = 'primary';
      if (isProcedureOrSurgery) {
        if (procedureIndex === 1) defaultRole = 'second_same_session';
        else if (procedureIndex >= 2) defaultRole = 'third_plus_same_session';
        procedureIndex += 1;
      }

      const sessionRole: SessionRole = input.sessionRoles?.[idx] ?? defaultRole;
      const isOfficialCghs = Boolean(srv.cghs_code && srv.cghs_source_type === 'cghs_benchmark');

      const baseInr = srv.cghs_base_inr !== null && srv.cghs_base_inr !== undefined
        ? Number(srv.cghs_base_inr)
        : null;
      const cghsAdjusted =
        baseInr !== null && Number.isFinite(baseInr) && baseInr > 0
          ? calculateCghsBenchmark({
              baseTierXNabhSemiPrivateInr: baseInr,
              cityTier: input.cityTier,
              accreditation: input.accreditation,
              ward: input.ward,
              wardAdjusts: Boolean(srv.ward_adjusts),
              superSpecialtyApplies: Boolean(srv.super_specialty_applies),
              sessionRole,
            })
          : null;

      if (cghsAdjusted) {
        knownBenchmarkSubtotal += Math.round(cghsAdjusted.adjustedBenchmarkInr * quantity);
      }

      const mlPred =
        baseInr !== null && Number.isFinite(baseInr) && baseInr > 0
          ? predictCostRange({
              baseCghsInr: baseInr,
              cityTier: input.cityTier,
              accreditation: input.accreditation,
              ward: input.ward,
              wardAdjusts: Boolean(srv.ward_adjusts),
              isSecondaryProcedure: sessionRole !== 'primary',
              complexityTier: input.complexityTier,
              category: srv.category,
            })
          : null;

      if (mlPred) {
        mlLowSum += Math.round(mlPred.p10Inr * quantity);
        mlExpectedSum += Math.round(mlPred.p50Inr * quantity);
        mlHighSum += Math.round(mlPred.p90Inr * quantity);
      }

      const fPrice = facilityPriceMap.get(sId);
      if (fPrice) {
        facilityMinSum += Math.round(Number(fPrice.min_inr) * quantity);
        facilityExpectedSum += Math.round(Number(fPrice.expected_inr) * quantity);
        facilityMaxSum += Math.round(Number(fPrice.max_inr) * quantity);
      } else {
        allFacilityPricesAvailable = false;
      }

      return {
        serviceId: sId,
        standardName: srv.standard_name,
        standardNameHi: srv.standard_name_hi,
        category: srv.category,
        quantity,
        wardAdjusts: Boolean(srv.ward_adjusts),
        sessionRole,
        isOfficialCghs,
        referenceSourceLabel: srv.cghs_source_label ?? null,
        cghsAdjusted,
        mlRange: mlPred
          ? {
              ...mlPred,
              isSyntheticCalibrated: true,
              disclaimer: 'Synthetic-trained ML cost-spread estimate — NOT a validated private-market hospital quotation.',
            }
          : null,
        facilityPrice: fPrice
          ? {
              status: 'available' as const,
              minInr: Math.round(Number(fPrice.min_inr) * quantity),
              expectedInr: Math.round(Number(fPrice.expected_inr) * quantity),
              maxInr: Math.round(Number(fPrice.max_inr) * quantity),
              sourceType: fPrice.source_type,
              sourceLabel: fPrice.source_label,
              evidenceLevel: fPrice.evidence_level,
              checkedDate: String(fPrice.checked_date).slice(0, 10),
              applicabilityScope: fPrice.applicability_scope,
            }
          : {
              status: 'unavailable' as const,
              label: input.facilityId
                ? 'Price not available — request quotation'
                : 'Select a facility or request quotation',
            },
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Check if CBC / USG / OPD benchmarks exist for the extra expense checklist
  const extraBenchRes = await pool.query(
    `SELECT s.code, s.standard_name, po.expected_inr
     FROM services s
     JOIN price_observations po ON po.service_id = s.id AND po.facility_id IS NULL AND po.status = 'approved'
     WHERE s.code IN ('SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_CN001')`
  );
  const cbcRow = extraBenchRes.rows.find((r) => r.code === 'SRV_LB012');
  const opdRow = extraBenchRes.rows.find((r) => r.code === 'SRV_CN001');

  const extraExpenseChecklist = [
    {
      key: 'pre_op_labs',
      label: 'Pre-procedure diagnostics (e.g. CBC)',
      status: cbcRow ? ('benchmark' as const) : ('unknown' as const),
      benchmarkInr: cbcRow ? Number(cbcRow.expected_inr) : null,
      displayValue: cbcRow
        ? `CGHS Ref: ₹${Number(cbcRow.expected_inr).toLocaleString('en-IN')} (CBC)`
        : 'Unknown — verify with hospital',
    },
    {
      key: 'medicines',
      label: 'Discharge medicines & pharmacy',
      status: 'unknown' as const,
      benchmarkInr: null,
      displayValue: 'Unknown — verify with hospital',
    },
    {
      key: 'consumables',
      label: 'Surgical consumables & implants (if applicable)',
      status: 'unknown' as const,
      benchmarkInr: null,
      displayValue: 'Unknown — verify with hospital',
    },
    {
      key: 'room_upgrade',
      label: 'Extra stay days or room category upgrade',
      status: 'unknown' as const,
      benchmarkInr: null,
      displayValue: 'Unknown — verify with hospital',
    },
    {
      key: 'followup',
      label: 'Follow-up OPD consultation',
      status: opdRow ? ('benchmark' as const) : ('unknown' as const),
      benchmarkInr: opdRow ? Number(opdRow.expected_inr) : null,
      displayValue: opdRow
        ? `CGHS Ref: ₹${Number(opdRow.expected_inr).toLocaleString('en-IN')} (OPD)`
        : 'Unknown — verify with hospital',
    },
    {
      key: 'travel',
      label: 'Patient / attendant travel & stay',
      status:
        input.travelEstimateInr !== null && input.travelEstimateInr !== undefined
          ? ('user_entered' as const)
          : ('unknown' as const),
      benchmarkInr: input.travelEstimateInr ?? null,
      displayValue:
        input.travelEstimateInr !== null && input.travelEstimateInr !== undefined
          ? `User estimate: ₹${Number(input.travelEstimateInr).toLocaleString('en-IN')}`
          : 'Unknown — enter your estimate if needed',
    },
  ];

  const unknownItemCount = extraExpenseChecklist.filter((e) => e.status === 'unknown').length;

  const taxPct = input.taxPct ?? 0;
  const discountInr = input.discountInr ?? 0;

  return {
    facility: facilityInfo,
    lineItems,
    extraExpenseChecklist,
    totals: {
      knownBenchmarkSubtotal,
      facilityQuotedSubtotal:
        input.facilityId && allFacilityPricesAvailable && lineItems.length > 0
          ? {
              minInr: applyTaxAndDiscount(facilityMinSum, taxPct, discountInr),
              expectedInr: applyTaxAndDiscount(facilityExpectedSum, taxPct, discountInr),
              maxInr: applyTaxAndDiscount(facilityMaxSum, taxPct, discountInr),
            }
          : null,
      mlEpisodeRange: {
        low: applyTaxAndDiscount(mlLowSum, taxPct, discountInr),
        expected: applyTaxAndDiscount(mlExpectedSum, taxPct, discountInr),
        high: applyTaxAndDiscount(mlHighSum, taxPct, discountInr),
      },
      taxPct,
      discountInr,
      unknownItemCount,
    },
    sourceDisclosure:
      'CGHS Oct 2025 base rates + ML spread calibrated on synthetic CGHS multipliers; facility quotes shown only when verified.',
    nonUniversalNotice:
      'CGHS rates apply to CGHS-empanelled HCOs and eligible beneficiaries only — NOT a universal private hospital ceiling.',
  };
}
