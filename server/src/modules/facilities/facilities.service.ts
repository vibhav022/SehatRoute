import { pool } from '../../config/db';
import { CompareFacilitiesInput, DoctorSearchQuery, FacilitySearchQuery } from './facilities.schema';
import { calculateDistanceKm, scoreFacilityObjective } from './ranking';

export class DatabaseUnavailableError extends Error {
  constructor(message = 'Connect PostgreSQL and run migrations/seed to view facility records.') {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

function parseUuidList(raw: string): string[] {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => uuidRegex.test(s));
}

export interface ServicePriceObservationInput {
  service_id: string;
  standard_name?: string;
  min_inr: unknown;
  expected_inr: unknown;
  max_inr: unknown;
  evidence_level: unknown;
  price_status: unknown;
  applicability_scope?: unknown;
  source_type?: unknown;
  source_label?: unknown;
  checked_date?: unknown;
}

const EVIDENCE_RANK: Record<'high' | 'medium' | 'low', number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Pure helper aggregating multi-service facility prices and per-service provenance.
 * Sums min/expected/max across all priced services and preserves partial/unavailable states.
 */
export function aggregateFacilityServicePrices(
  relevantServices: ServicePriceObservationInput[],
  requestedServiceIds: string[]
) {
  const approvedPrices = relevantServices.filter(
    (s) => s.price_status === 'approved' && s.expected_inr !== null && s.expected_inr !== undefined
  );

  const expectedCount =
    requestedServiceIds.length > 0 ? requestedServiceIds.length : relevantServices.length;

  let priceStatus: 'available' | 'partial' | 'unavailable' = 'unavailable';
  if (approvedPrices.length > 0) {
    priceStatus =
      expectedCount > 0 && approvedPrices.length < expectedCount ? 'partial' : 'available';
  }

  const minInr =
    approvedPrices.length > 0
      ? approvedPrices.reduce((acc, p) => acc + Number(p.min_inr ?? p.expected_inr), 0)
      : null;
  const expectedInr =
    approvedPrices.length > 0
      ? approvedPrices.reduce((acc, p) => acc + Number(p.expected_inr), 0)
      : null;
  const maxInr =
    approvedPrices.length > 0
      ? approvedPrices.reduce((acc, p) => acc + Number(p.max_inr ?? p.expected_inr), 0)
      : null;

  let evidenceLevel: 'high' | 'medium' | 'low' | 'none' = 'none';
  if (approvedPrices.length > 0) {
    let minRank = 3;
    for (const p of approvedPrices) {
      const lv = String(p.evidence_level) as 'high' | 'medium' | 'low';
      const r = EVIDENCE_RANK[lv] ?? 1;
      if (r < minRank) minRank = r;
    }
    evidenceLevel = minRank === 3 ? 'high' : minRank === 2 ? 'medium' : 'low';
  }

  const distinctSources = new Set(
    approvedPrices.map((p) => String(p.source_label ?? p.source_type ?? 'unknown'))
  );

  const firstPrice = approvedPrices[0];
  const servicePrices = relevantServices.map((s) => {
    const isApproved = s.price_status === 'approved' && s.expected_inr !== null;
    return {
      serviceId: s.service_id,
      standardName: s.standard_name ?? 'Service',
      status: isApproved ? ('available' as const) : ('unavailable' as const),
      minInr: isApproved ? Number(s.min_inr) : null,
      expectedInr: isApproved ? Number(s.expected_inr) : null,
      maxInr: isApproved ? Number(s.max_inr) : null,
      sourceType: isApproved ? (s.source_type as string) ?? null : null,
      sourceLabel: isApproved ? (s.source_label as string) ?? null : null,
      evidenceLevel: isApproved ? ((s.evidence_level as 'high' | 'medium' | 'low') ?? 'low') : 'none',
      checkedDate: isApproved && s.checked_date ? String(s.checked_date).slice(0, 10) : null,
      applicabilityScope: isApproved ? (s.applicability_scope as string) ?? null : null,
    };
  });

  return {
    status: priceStatus,
    minInr,
    expectedInr,
    maxInr,
    sourceType: distinctSources.size > 1 ? 'mixed' : (firstPrice?.source_type as string) ?? null,
    sourceLabel:
      distinctSources.size > 1
        ? `Multiple sources (${distinctSources.size})`
        : (firstPrice?.source_label as string) ?? null,
    mixedSources: distinctSources.size > 1,
    evidenceLevel,
    checkedDate: firstPrice?.checked_date ? String(firstPrice.checked_date).slice(0, 10) : null,
    applicabilityScope: (firstPrice?.applicability_scope as string) ?? null,
    missingCount: Math.max(0, expectedCount - approvedPrices.length),
    servicePrices,
  };
}

export async function searchFacilitiesService(query: FacilitySearchQuery) {
  const serviceIds = parseUuidList(query.serviceIds);
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!query.includePending) {
    conditions.push(`f.verification_status = 'verified'`);
  }
  if (!query.includeDemo) {
    conditions.push(`f.is_demo_synthetic = FALSE`);
  }
  if (query.type !== 'all') {
    params.push(query.type);
    conditions.push(`f.facility_type = $${params.length}`);
  }
  if (query.city) {
    params.push(query.city);
    conditions.push(`f.city ILIKE $${params.length}`);
  }
  if (query.accreditation) {
    params.push(query.accreditation);
    conditions.push(`f.accreditation = $${params.length}`);
  }
  if (query.pmjay) {
    conditions.push(`f.pmjay_empaneled = TRUE`);
  }
  if (query.emergency) {
    conditions.push(`f.emergency_24x7 = TRUE`);
  }
  if (query.q) {
    params.push(`%${query.q}%`);
    conditions.push(
      `(f.name ILIKE $${params.length}
        OR COALESCE(f.area, '') ILIKE $${params.length}
        OR f.city ILIKE $${params.length}
        OR EXISTS (
          SELECT 1 FROM facility_services fs2
          JOIN services s2 ON s2.id = fs2.service_id
          WHERE fs2.facility_id = f.id
            AND (s2.standard_name ILIKE $${params.length} OR s2.specialty ILIKE $${params.length})
        ))`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  let rows: Array<Record<string, unknown>>;
  try {
    const res = await pool.query(
      `SELECT
         f.id, f.is_demo_synthetic, f.name, f.facility_type, f.abdm_hfr_id,
         f.address_line, f.area, f.city, f.state, f.pincode, f.city_tier,
         f.lat, f.lng, f.phone, f.website, f.emergency_24x7,
         f.nabh_accredited, f.pmjay_empaneled, f.cghs_empaneled,
         f.accreditation, f.verification_status,
         (SELECT COUNT(*)::int FROM doctors d WHERE d.facility_id = f.id AND d.verification_status = 'verified') AS doctor_count,
         (SELECT COUNT(*)::int FROM facility_services fs WHERE fs.facility_id = f.id AND fs.is_available = TRUE) AS total_services_count
       FROM facilities f
       ${whereClause}
       ORDER BY f.name`,
      params
    );
    rows = res.rows;
  } catch {
    throw new DatabaseUnavailableError();
  }

  const facilityIds = rows.map((r) => r.id as string);
  if (facilityIds.length === 0) {
    return {
      meta: {
        total: 0,
        dbAvailable: true,
        locationUsed: query.lat !== undefined && query.lng !== undefined,
        criteriaLabel: 'Based on objective user-selected requirements only',
      },
      facilities: [],
    };
  }

  // Fetch services + latest approved (or outdated) prices for matched facilities
  const svcRes = await pool.query(
    `SELECT
       fs.facility_id,
       s.id AS service_id, s.standard_name, s.standard_name_hi, s.category, s.specialty,
       po.min_inr, po.expected_inr, po.max_inr, po.evidence_level, po.status AS price_status,
       po.applicability_scope,
       ps.source_type, ps.source_label, ps.checked_date
     FROM facility_services fs
     JOIN services s ON s.id = fs.service_id
     LEFT JOIN LATERAL (
       SELECT * FROM price_observations p
       WHERE p.facility_id = fs.facility_id
         AND p.service_id = fs.service_id
         AND p.status IN ('approved', 'outdated')
       ORDER BY CASE WHEN p.status = 'approved' THEN 1 ELSE 2 END, p.updated_at DESC
       LIMIT 1
     ) po ON TRUE
     LEFT JOIN price_sources ps ON ps.id = po.price_source_id
     WHERE fs.facility_id = ANY($1::uuid[]) AND fs.is_available = TRUE`,
    [facilityIds]
  );

  const servicesByFacility = new Map<string, Array<Record<string, unknown>>>();
  for (const row of svcRes.rows) {
    const fId = row.facility_id as string;
    const list = servicesByFacility.get(fId) ?? [];
    list.push(row);
    servicesByFacility.set(fId, list);
  }

  const hasUserCoords = query.lat !== undefined && query.lng !== undefined;

  // First pass: compute distance & price summary for peer normalization
  const enriched = rows
    .map((f) => {
      const fId = f.id as string;
      const fServices = servicesByFacility.get(fId) ?? [];
      const fLat = typeof f.lat === 'number' ? f.lat : null;
      const fLng = typeof f.lng === 'number' ? f.lng : null;
      const distanceKm =
        hasUserCoords && fLat !== null && fLng !== null
          ? calculateDistanceKm(query.lat!, query.lng!, fLat, fLng)
          : null;

      const relevantServices =
        serviceIds.length > 0
          ? fServices.filter((s) => serviceIds.includes(s.service_id as string))
          : query.specialty
          ? fServices.filter((s) =>
              String(s.specialty).toLowerCase().includes(query.specialty.toLowerCase())
            )
          : fServices;

      const specialtyMatched =
        !query.specialty ||
        fServices.some((s) =>
          String(s.specialty).toLowerCase().includes(query.specialty.toLowerCase())
        );

      const hasOutdated = relevantServices.some((s) => s.price_status === 'outdated');
      const priceSummary = aggregateFacilityServicePrices(
        relevantServices as unknown as ServicePriceObservationInput[],
        serviceIds
      );

      return {
        row: f,
        distanceKm,
        relevantServices,
        specialtyMatched,
        priceSummary,
        hasOutdated,
      };
    })
    .filter((item) => {
      if (query.maxDistanceKm && item.distanceKm !== null && item.distanceKm > query.maxDistanceKm) {
        return false;
      }
      if (
        query.budgetMaxInr &&
        item.priceSummary.expectedInr !== null &&
        item.priceSummary.expectedInr > query.budgetMaxInr * 1.2
      ) {
        return false;
      }
      return true;
    });

  const peerExpectedValues = enriched
    .map((e) => e.priceSummary.expectedInr)
    .filter((v): v is number => v !== null);
  const peerMaxExpectedInr = peerExpectedValues.length ? Math.max(...peerExpectedValues) : null;

  const peerDistances = enriched
    .map((e) => e.distanceKm)
    .filter((v): v is number => v !== null);
  const peerMaxDistanceKm = peerDistances.length ? Math.max(...peerDistances) : null;

  const results = enriched.map((item) => {
    const match = scoreFacilityObjective(
      {
        id: item.row.id as string,
        name: item.row.name as string,
        matchedServicesCount: item.relevantServices.length,
        requestedServicesCount: serviceIds.length,
        specialtyMatched: item.specialtyMatched,
        hasSpecialtyFilter: Boolean(query.specialty),
        expectedInr: item.priceSummary.expectedInr,
        priceStatus: item.priceSummary.status,
        evidenceLevel: item.priceSummary.evidenceLevel,
        hasOutdatedPrice: item.hasOutdated,
        distanceKm: item.distanceKm,
        budgetMaxInr: query.budgetMaxInr,
        maxDistanceKm: query.maxDistanceKm,
        peerMaxExpectedInr,
        peerMaxDistanceKm,
      },
      {
        service: query.weightService,
        priceFit: query.weightPrice,
        distance: query.weightDistance,
        evidence: query.weightEvidence,
      }
    );

    return {
      id: item.row.id,
      isDemoSynthetic: Boolean(item.row.is_demo_synthetic),
      name: item.row.name,
      facilityType: item.row.facility_type,
      abdmHfrId: item.row.abdm_hfr_id,
      addressLine: item.row.address_line,
      area: item.row.area,
      city: item.row.city,
      state: item.row.state,
      pincode: item.row.pincode,
      cityTier: item.row.city_tier,
      lat: item.row.lat,
      lng: item.row.lng,
      phone: item.row.phone,
      website: item.row.website,
      emergency24x7: Boolean(item.row.emergency_24x7),
      nabhAccredited: Boolean(item.row.nabh_accredited),
      pmjayEmpaneled: Boolean(item.row.pmjay_empaneled),
      cghsEmpaneled: Boolean(item.row.cghs_empaneled),
      accreditation: item.row.accreditation,
      verificationStatus: item.row.verification_status,
      doctorCount: Number(item.row.doctor_count ?? 0),
      totalServicesCount: Number(item.row.total_services_count ?? 0),
      distanceKm: item.distanceKm,
      matchedServices: item.relevantServices.slice(0, 6).map((s) => ({
        id: s.service_id,
        standardName: s.standard_name,
        standardNameHi: s.standard_name_hi,
        category: s.category,
        specialty: s.specialty,
      })),
      priceSummary: item.priceSummary,
      match,
    };
  });

  results.sort((a, b) => {
    if (query.sortBy === 'distance') {
      return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
    }
    if (query.sortBy === 'price_low') {
      return (a.priceSummary.expectedInr ?? 9999999) - (b.priceSummary.expectedInr ?? 9999999);
    }
    if (query.sortBy === 'evidence') {
      return b.match.breakdown.evidence - a.match.breakdown.evidence;
    }
    return b.match.totalScore - a.match.totalScore;
  });

  return {
    meta: {
      total: results.length,
      dbAvailable: true,
      locationUsed: hasUserCoords,
      criteriaLabel: 'Based on objective user-selected requirements only',
    },
    facilities: results,
  };
}

export async function compareFacilitiesService(input: CompareFacilitiesInput) {
  let facRes;
  try {
    facRes = await pool.query(
      `SELECT f.*,
         (SELECT COUNT(*)::int FROM doctors d WHERE d.facility_id = f.id AND d.verification_status = 'verified') AS doctor_count
       FROM facilities f
       WHERE f.id = ANY($1::uuid[])`,
      [input.facilityIds]
    );
  } catch {
    throw new DatabaseUnavailableError();
  }

  const svcRes = await pool.query(
    `SELECT
       fs.facility_id,
       s.id AS service_id, s.standard_name, s.category,
       po.min_inr, po.expected_inr, po.max_inr, po.evidence_level, po.status AS price_status,
       ps.source_type, ps.source_label, ps.checked_date
     FROM facility_services fs
     JOIN services s ON s.id = fs.service_id
     LEFT JOIN LATERAL (
       SELECT * FROM price_observations p
       WHERE p.facility_id = fs.facility_id AND p.service_id = fs.service_id AND p.status = 'approved'
       ORDER BY p.updated_at DESC
       LIMIT 1
     ) po ON TRUE
     LEFT JOIN price_sources ps ON ps.id = po.price_source_id
     WHERE fs.facility_id = ANY($1::uuid[]) AND fs.is_available = TRUE`,
    [input.facilityIds]
  );

  const hasCoords = input.lat !== undefined && input.lat !== null && input.lng !== undefined && input.lng !== null;

  const facilities = facRes.rows.map((f) => ({
    id: f.id,
    name: f.name,
    isDemoSynthetic: Boolean(f.is_demo_synthetic),
    facilityType: f.facility_type,
    area: f.area,
    city: f.city,
    accreditation: f.accreditation,
    pmjayEmpaneled: Boolean(f.pmjay_empaneled),
    cghsEmpaneled: Boolean(f.cghs_empaneled),
    emergency24x7: Boolean(f.emergency_24x7),
    doctorCount: Number(f.doctor_count ?? 0),
    distanceKm:
      hasCoords && typeof f.lat === 'number' && typeof f.lng === 'number'
        ? calculateDistanceKm(input.lat!, input.lng!, f.lat, f.lng)
        : null,
  }));

  // Build service matrix across requested or common services
  const serviceMap = new Map<string, { serviceId: string; serviceName: string; category: string }>();
  for (const row of svcRes.rows) {
    if (input.serviceIds.length > 0 && !input.serviceIds.includes(row.service_id)) continue;
    serviceMap.set(row.service_id, {
      serviceId: row.service_id,
      serviceName: row.standard_name,
      category: row.category,
    });
  }

  const servicesMatrix = Array.from(serviceMap.values()).map((srv) => {
    const byFacility: Record<string, unknown> = {};
    for (const fId of input.facilityIds) {
      const match = svcRes.rows.find(
        (r) => r.facility_id === fId && r.service_id === srv.serviceId
      );
      if (!match) {
        byFacility[fId] = { status: 'not_offered', label: 'Not listed' };
      } else if (!match.expected_inr) {
        byFacility[fId] = {
          status: 'unavailable',
          label: 'Price not available — request quotation',
        };
      } else {
        byFacility[fId] = {
          status: 'available',
          minInr: Number(match.min_inr),
          expectedInr: Number(match.expected_inr),
          maxInr: Number(match.max_inr),
          sourceType: match.source_type,
          sourceLabel: match.source_label,
          evidenceLevel: match.evidence_level,
          checkedDate: match.checked_date ? String(match.checked_date).slice(0, 10) : null,
        };
      }
    }
    return { ...srv, byFacility };
  });

  return {
    facilities,
    servicesMatrix,
    disclaimer: 'Comparison uses available facility and pricing evidence only — not clinical outcome quality.',
  };
}

export async function searchDoctorsService(query: DoctorSearchQuery) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.verifiedOnly) {
    conditions.push(`d.verification_status = 'verified'`);
    conditions.push(`(f.id IS NULL OR f.verification_status = 'verified')`);
  }
  if (!query.includeDemo) {
    conditions.push(`d.is_demo_synthetic = FALSE`);
  }
  if (query.facilityId) {
    params.push(query.facilityId);
    conditions.push(`d.facility_id = $${params.length}`);
  }
  if (query.city) {
    params.push(query.city);
    conditions.push(`f.city ILIKE $${params.length}`);
  }
  if (query.specialty) {
    params.push(`%${query.specialty}%`);
    conditions.push(`d.specialty ILIKE $${params.length}`);
  }
  if (query.q) {
    params.push(`%${query.q}%`);
    conditions.push(
      `(d.full_name ILIKE $${params.length}
        OR d.specialty ILIKE $${params.length}
        OR d.qualification ILIKE $${params.length}
        OR d.registration_no ILIKE $${params.length})`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const hasUserCoords = query.lat !== undefined && query.lng !== undefined;

  try {
    const res = await pool.query(
      `SELECT
         d.id, d.is_demo_synthetic, d.full_name, d.registration_no,
         d.state_medical_council, d.qualification, d.specialty,
         d.specialty_evidence, d.verification_status,
         f.id AS facility_id, f.name AS facility_name, f.city AS facility_city,
         f.area AS facility_area, f.lat AS facility_lat, f.lng AS facility_lng
       FROM doctors d
       LEFT JOIN facilities f ON f.id = d.facility_id
       ${where}
       ORDER BY d.full_name`,
      params
    );

    let doctors = res.rows.map((row) => {
      const fLat = typeof row.facility_lat === 'number' ? row.facility_lat : null;
      const fLng = typeof row.facility_lng === 'number' ? row.facility_lng : null;
      const distanceKm =
        hasUserCoords && fLat !== null && fLng !== null
          ? calculateDistanceKm(query.lat!, query.lng!, fLat, fLng)
          : null;

      return {
        ...row,
        distanceKm,
      };
    });

    if (query.maxDistanceKm !== undefined && hasUserCoords) {
      doctors = doctors.filter(
        (d) => d.distanceKm !== null && d.distanceKm <= query.maxDistanceKm!
      );
    }

    if (query.sortBy === 'distance' && hasUserCoords) {
      doctors.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }

    return {
      doctors,
      locationUsed: hasUserCoords,
      note: 'Specialty evidence and registration status do not imply a clinical quality ranking.',
    };
  } catch {
    throw new DatabaseUnavailableError();
  }
}
