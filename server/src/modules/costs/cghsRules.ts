export type CityTier = 'X' | 'Y' | 'Z';
export type AccreditationTier = 'non_nabh' | 'nabh_nabl' | 'super_specialty' | 'unknown';
export type WardType = 'general' | 'semi_private' | 'private' | 'uniform';
export type SessionRole =
  | 'primary'
  | 'second_same_session'
  | 'third_plus_same_session'
  | 'bilateral_second_side'
  | 'within_package_period';

export const CITY_TIER_MULTIPLIER: Record<CityTier, number> = {
  X: 1.0,
  Y: 0.9,
  Z: 0.8,
};

export const ACCREDITATION_MULTIPLIER: Record<AccreditationTier, number> = {
  non_nabh: 0.85,
  nabh_nabl: 1.0,
  super_specialty: 1.15,
  unknown: 1.0,
};

export const WARD_MULTIPLIER: Record<WardType, number> = {
  general: 0.95,
  semi_private: 1.0,
  private: 1.05,
  uniform: 1.0,
};

export const SESSION_ROLE_MULTIPLIER: Record<SessionRole, number> = {
  primary: 1.0,
  second_same_session: 0.5,
  third_plus_same_session: 0.25,
  bilateral_second_side: 0.5,
  within_package_period: 0.75,
};

export interface CghsAdjustmentInput {
  baseTierXNabhSemiPrivateInr: number;
  cityTier: CityTier;
  accreditation: AccreditationTier;
  ward: WardType;
  wardAdjusts: boolean;
  superSpecialtyApplies: boolean;
  sessionRole?: SessionRole;
}

export interface CghsAuditStep {
  label: string;
  factor: number;
  runningInr: number;
  note: string;
}

export interface CghsAdjustmentResult {
  baseInr: number;
  adjustedBenchmarkInr: number;
  steps: CghsAuditStep[];
  applicabilityDisclaimer: string;
  reference: string;
}

/**
 * Deterministic CGHS Oct 2025 Benchmark Engine
 * OM F.No. 5-16/CGHS(HQ)/HEC/2024(Part I) dated 03.10.2025, effective 13.10.2025.
 */
export function calculateCghsBenchmark(input: CghsAdjustmentInput): CghsAdjustmentResult {
  let running = input.baseTierXNabhSemiPrivateInr;
  const steps: CghsAuditStep[] = [
    {
      label: 'CGHS Oct 2025 Base (Tier X / NABH / Semi-Private)',
      factor: 1.0,
      runningInr: round2(running),
      note: 'Official notified base rate',
    },
  ];

  // 1. City Tier
  const tierMult = CITY_TIER_MULTIPLIER[input.cityTier];
  running *= tierMult;
  steps.push({
    label: `City Tier ${input.cityTier}`,
    factor: tierMult,
    runningInr: round2(running),
    note: input.cityTier === 'X' ? 'Metro base (100%)' : input.cityTier === 'Y' ? '-10% Tier Y' : '-20% Tier Z',
  });

  // 2. Accreditation (Super-speciality 1.15 applies ONLY when superSpecialtyApplies === true)
  const effectiveAcc: AccreditationTier =
    input.accreditation === 'super_specialty' && !input.superSpecialtyApplies
      ? 'nabh_nabl'
      : input.accreditation;
  const accMult = ACCREDITATION_MULTIPLIER[effectiveAcc];
  running *= accMult;
  steps.push({
    label: `Accreditation (${input.accreditation})`,
    factor: accMult,
    runningInr: round2(running),
    note:
      input.accreditation === 'super_specialty' && !input.superSpecialtyApplies
        ? 'Super-speciality uplift not applicable to this service (treated as NABH 1.0)'
        : `Multiplier ${accMult}x`,
  });

  // 3. Ward Adjustment (ONLY when wardAdjusts === true)
  const wardMult = input.wardAdjusts ? WARD_MULTIPLIER[input.ward] : 1.0;
  running *= wardMult;
  steps.push({
    label: `Ward (${input.ward})`,
    factor: wardMult,
    runningInr: round2(running),
    note: input.wardAdjusts
      ? `Ward multiplier ${wardMult}x applied`
      : 'Ward-invariant service (OPD/lab/imaging/daycare)',
  });

  // 4. Session Role
  const role: SessionRole = input.sessionRole ?? 'primary';
  const roleMult = SESSION_ROLE_MULTIPLIER[role];
  running *= roleMult;
  if (role !== 'primary') {
    steps.push({
      label: `Session Role (${role})`,
      factor: roleMult,
      runningInr: round2(running),
      note: `CGHS multiple-procedure rule (${roleMult * 100}%)`,
    });
  }

  return {
    baseInr: round2(input.baseTierXNabhSemiPrivateInr),
    adjustedBenchmarkInr: Math.round(running),
    steps,
    applicabilityDisclaimer:
      'Applies to CGHS-empanelled HCOs and eligible CGHS reimbursement claims only — NOT a universal price ceiling for private cash patients.',
    reference: 'CGHS OM F.No. 5-16/CGHS(HQ)/HEC/2024(Part I) dated 03.10.2025, effective 13.10.2025',
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
