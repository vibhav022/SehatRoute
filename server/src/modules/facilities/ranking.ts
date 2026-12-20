export const INDORE_FALLBACK_CENTER = {
  lat: 22.7196,
  lng: 75.8577,
};

export interface RankingWeights {
  service: number;
  priceFit: number;
  distance: number;
  evidence: number;
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  service: 35,
  priceFit: 25,
  distance: 25,
  evidence: 15,
};

export interface FacilityRankInput {
  id: string;
  name: string;
  matchedServicesCount: number;
  requestedServicesCount: number;
  specialtyMatched: boolean;
  hasSpecialtyFilter: boolean;
  expectedInr: number | null;
  priceStatus: 'available' | 'partial' | 'unavailable';
  evidenceLevel: 'high' | 'medium' | 'low' | 'none';
  hasOutdatedPrice?: boolean;
  distanceKm: number | null;
  budgetMaxInr?: number | null;
  maxDistanceKm?: number | null;
  peerMaxExpectedInr?: number | null;
  peerMaxDistanceKm?: number | null;
}

export type MatchLabel = 'Strong match' | 'Budget option' | 'Partial data' | 'More info needed';

export interface FacilityMatchResult {
  totalScore: number;
  label: MatchLabel;
  breakdown: {
    service: number;
    priceFit: number;
    distance: number;
    evidence: number;
  };
  reasons: string[];
  warnings: string[];
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine great-circle distance in kilometers.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function normalizeWeights(raw?: Partial<RankingWeights>): RankingWeights {
  const s = Math.max(0, raw?.service ?? DEFAULT_RANKING_WEIGHTS.service);
  const p = Math.max(0, raw?.priceFit ?? DEFAULT_RANKING_WEIGHTS.priceFit);
  const d = Math.max(0, raw?.distance ?? DEFAULT_RANKING_WEIGHTS.distance);
  const e = Math.max(0, raw?.evidence ?? DEFAULT_RANKING_WEIGHTS.evidence);
  const sum = s + p + d + e;
  if (sum <= 0) {
    return { service: 0.35, priceFit: 0.25, distance: 0.25, evidence: 0.15 };
  }
  return {
    service: s / sum,
    priceFit: p / sum,
    distance: d / sum,
    evidence: e / sum,
  };
}

/**
 * Pure objective matching scorer.
 * NEVER uses age, gender, or any demographic attribute to filter or rank.
 */
export function scoreFacilityObjective(
  input: FacilityRankInput,
  rawWeights?: Partial<RankingWeights>
): FacilityMatchResult {
  const w = normalizeWeights(rawWeights);
  const reasons: string[] = [];
  const warnings: string[] = [];

  // 1. Service Match (0..1)
  let serviceScore = 1.0;
  if (input.requestedServicesCount > 0) {
    serviceScore = Math.min(1, input.matchedServicesCount / input.requestedServicesCount);
    if (input.matchedServicesCount === input.requestedServicesCount) {
      reasons.push(`Offers all ${input.requestedServicesCount} requested service(s)`);
    } else if (input.matchedServicesCount > 0) {
      reasons.push(
        `Offers ${input.matchedServicesCount} of ${input.requestedServicesCount} requested service(s)`
      );
      warnings.push('Some requested services are not listed at this facility');
    } else {
      warnings.push('Requested service(s) not confirmed in facility catalogue');
    }
  } else if (input.hasSpecialtyFilter) {
    serviceScore = input.specialtyMatched ? 1.0 : 0.25;
    if (input.specialtyMatched) {
      reasons.push('Matches requested specialty department');
    } else {
      warnings.push('Requested specialty not listed');
    }
  }

  // 2. Price Fit (0..1)
  let priceFitScore = 0.35;
  if (input.priceStatus === 'unavailable' || input.expectedInr === null) {
    priceFitScore = 0.35;
    warnings.push('Price unavailable — request quotation');
  } else if (input.budgetMaxInr && input.budgetMaxInr > 0) {
    if (input.expectedInr <= input.budgetMaxInr) {
      const savingsRatio = Math.max(0, 1 - input.expectedInr / (input.budgetMaxInr * 1.25));
      priceFitScore = Math.min(1, 0.75 + savingsRatio * 0.25);
      reasons.push(
        `Expected cost ₹${input.expectedInr.toLocaleString('en-IN')} fits within ₹${input.budgetMaxInr.toLocaleString('en-IN')} budget`
      );
    } else {
      const overRatio = (input.expectedInr - input.budgetMaxInr) / input.budgetMaxInr;
      priceFitScore = Math.max(0.1, 0.65 - overRatio * 0.5);
      warnings.push(
        `Expected cost ₹${input.expectedInr.toLocaleString('en-IN')} exceeds ₹${input.budgetMaxInr.toLocaleString('en-IN')} budget`
      );
    }
  } else if (input.peerMaxExpectedInr && input.peerMaxExpectedInr > 0) {
    priceFitScore = Math.max(
      0.3,
      Math.min(1, 1 - (input.expectedInr / input.peerMaxExpectedInr) * 0.65)
    );
    reasons.push(`Transparent expected tariff: ₹${input.expectedInr.toLocaleString('en-IN')}`);
  } else {
    priceFitScore = 0.75;
    reasons.push(`Transparent expected tariff: ₹${input.expectedInr.toLocaleString('en-IN')}`);
  }

  if (input.priceStatus === 'partial') {
    warnings.push('Pricing available for only part of the requested services');
  }

  // 3. Distance (0..1)
  let distanceScore = 0.5;
  if (input.distanceKm !== null) {
    const cap =
      input.maxDistanceKm && input.maxDistanceKm > 0
        ? input.maxDistanceKm
        : Math.max(input.peerMaxDistanceKm ?? 15, 10);
    distanceScore = Math.max(0.1, Math.min(1, 1 - (input.distanceKm / (cap * 1.25)) * 0.85));
    reasons.push(`${input.distanceKm} km from selected location`);
  } else {
    warnings.push('Distance unavailable (location not shared)');
  }

  // 4. Evidence Completeness (0..1)
  const evidenceMap: Record<FacilityRankInput['evidenceLevel'], number> = {
    high: 1.0,
    medium: 0.65,
    low: 0.35,
    none: 0.15,
  };
  let evidenceScore = evidenceMap[input.evidenceLevel];
  if (input.hasOutdatedPrice) {
    evidenceScore = Math.max(0.15, evidenceScore - 0.25);
    warnings.push('Some pricing records are outdated and pending refresh');
  }
  if (input.evidenceLevel === 'high') {
    reasons.push('High-evidence verified pricing source');
  } else if (input.evidenceLevel === 'none') {
    warnings.push('No approved pricing evidence on file yet');
  }

  const totalScore = Math.round(
    (serviceScore * w.service +
      priceFitScore * w.priceFit +
      distanceScore * w.distance +
      evidenceScore * w.evidence) *
      100
  );

  let label: MatchLabel = 'Partial data';
  if (totalScore >= 75 && input.priceStatus !== 'unavailable') {
    label = 'Strong match';
  } else if (priceFitScore >= 0.78 && input.priceStatus === 'available') {
    label = 'Budget option';
  } else if (input.priceStatus === 'unavailable' && totalScore < 55) {
    label = 'More info needed';
  }

  return {
    totalScore,
    label,
    breakdown: {
      service: Math.round(serviceScore * 100),
      priceFit: Math.round(priceFitScore * 100),
      distance: Math.round(distanceScore * 100),
      evidence: Math.round(evidenceScore * 100),
    },
    reasons,
    warnings,
  };
}
