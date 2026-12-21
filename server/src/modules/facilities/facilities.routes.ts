import { Request, Response, Router } from 'express';
import { pool } from '../../config/db';
import { validateBody } from '../../middleware/validate';
import { geocodeLocation, reverseGeocodeLocation } from '../../services/geocoding';
import {
  CompareFacilitiesSchema,
  DoctorSearchQuerySchema,
  FacilitySearchQuerySchema,
} from './facilities.schema';
import {
  compareFacilitiesService,
  DatabaseUnavailableError,
  searchDoctorsService,
  searchFacilitiesService,
} from './facilities.service';

export const facilitiesRouter = Router();
export const servicesRouter = Router();
export const doctorsRouter = Router();

function handleDbError(err: unknown, res: Response): boolean {
  if (err instanceof DatabaseUnavailableError) {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: err.message,
    });
    return true;
  }
  return false;
}

// GET /api/services?q=&specialty=
servicesRouter.get('/', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const specialty = typeof req.query.specialty === 'string' ? req.query.specialty.trim() : '';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(s.standard_name ILIKE $${params.length}
        OR COALESCE(s.standard_name_hi, '') ILIKE $${params.length}
        OR COALESCE(s.cghs_code, '') ILIKE $${params.length}
        OR s.synonyms_json::text ILIKE $${params.length})`
    );
  }

  if (specialty) {
    params.push(specialty);
    conditions.push(`s.specialty ILIKE $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT
         s.id, s.code, s.cghs_code, s.standard_name, s.standard_name_hi,
         s.synonyms_json, s.category, s.specialty, s.ward_adjusts,
         s.super_specialty_applies, s.stay_days_cap,
         po.expected_inr AS cghs_base_inr,
         ps.checked_date AS cghs_checked_date
       FROM services s
       LEFT JOIN price_observations po
         ON po.service_id = s.id AND po.facility_id IS NULL AND po.status = 'approved'
       LEFT JOIN price_sources ps ON ps.id = po.price_source_id
       ${whereClause}
       ORDER BY s.category, s.standard_name`,
      params
    );
    res.json({ services: result.rows });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view services.',
    });
  }
});

// STATIC ROUTES FIRST (before /:id)
// GET /api/facilities/geocode?city=&area=&pincode=
facilitiesRouter.get('/geocode', async (req: Request, res: Response) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const area = typeof req.query.area === 'string' ? req.query.area.trim() : undefined;
  const pincode = typeof req.query.pincode === 'string' ? req.query.pincode.trim() : undefined;

  if (!city && !pincode) {
    res.status(400).json({ error: 'city or pincode is required' });
    return;
  }

  const result = await geocodeLocation(city, area, pincode);
  res.json(result);
});

// GET /api/facilities/reverse-geocode?lat=&lng=
facilitiesRouter.get('/reverse-geocode', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'Valid lat and lng are required' });
    return;
  }
  const result = await reverseGeocodeLocation(lat, lng);
  res.json(result);
});

// GET /api/facilities/search
facilitiesRouter.get('/search', async (req: Request, res: Response) => {
  const parsed = FacilitySearchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid search parameters', details: parsed.error.flatten() });
    return;
  }

  try {
    const data = await searchFacilitiesService(parsed.data);
    res.json(data);
  } catch (err) {
    if (!handleDbError(err, res)) throw err;
  }
});

// POST /api/facilities/compare
facilitiesRouter.post(
  '/compare',
  validateBody(CompareFacilitiesSchema),
  async (req: Request, res: Response) => {
    try {
      const data = await compareFacilitiesService(req.body);
      res.json(data);
    } catch (err) {
      if (!handleDbError(err, res)) throw err;
    }
  }
);

// GET /api/facilities?city=&type=&pmjay=&emergency=
facilitiesRouter.get('/', async (req: Request, res: Response) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
  const pmjay = req.query.pmjay === 'true';
  const emergency = req.query.emergency === 'true';

  const conditions: string[] = [`f.verification_status = 'verified'`];
  const params: unknown[] = [];

  if (city) {
    params.push(city);
    conditions.push(`f.city ILIKE $${params.length}`);
  }
  if (type) {
    params.push(type);
    conditions.push(`f.facility_type = $${params.length}`);
  }
  if (pmjay) {
    conditions.push(`f.pmjay_empaneled = TRUE`);
  }
  if (emergency) {
    conditions.push(`f.emergency_24x7 = TRUE`);
  }

  try {
    const result = await pool.query(
      `SELECT
         f.id, f.is_demo_synthetic, f.name, f.facility_type, f.abdm_hfr_id,
         f.address_line, f.area, f.city, f.state, f.pincode, f.city_tier,
         f.lat, f.lng, f.phone, f.website, f.emergency_24x7,
         f.nabh_accredited, f.pmjay_empaneled, f.cghs_empaneled,
         f.accreditation, f.verification_status,
         COUNT(DISTINCT fs.service_id)::int AS service_count
       FROM facilities f
       LEFT JOIN facility_services fs ON fs.facility_id = f.id AND fs.is_available = TRUE
       WHERE ${conditions.join(' AND ')}
       GROUP BY f.id
       ORDER BY f.name`,
      params
    );
    res.json({ facilities: result.rows });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view facility records.',
    });
  }
});

// GET /api/facilities/:id
facilitiesRouter.get('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);

  try {
    const facilityRes = await pool.query(
      `SELECT * FROM facilities WHERE id = $1 AND verification_status = 'verified' LIMIT 1`,
      [id]
    );

    if (!facilityRes.rowCount) {
      res.status(404).json({ error: 'Verified facility not found' });
      return;
    }

    const doctorsRes = await pool.query(
      `SELECT id, is_demo_synthetic, full_name, registration_no, state_medical_council,
              qualification, specialty, specialty_evidence, verification_status
       FROM doctors
       WHERE facility_id = $1 AND verification_status = 'verified'
       ORDER BY full_name`,
      [id]
    );

    const servicesRes = await pool.query(
      `SELECT
         s.id, s.code, s.cghs_code, s.standard_name, s.standard_name_hi,
         s.category, s.specialty,
         po.id AS price_observation_id,
         po.min_inr, po.expected_inr, po.max_inr,
         po.ward_scope, po.applicability_scope, po.evidence_level, po.status AS price_status,
         ps.source_type, ps.source_label, ps.checked_date
       FROM facility_services fs
       JOIN services s ON s.id = fs.service_id
       LEFT JOIN LATERAL (
         SELECT * FROM price_observations p
         WHERE p.facility_id = fs.facility_id
           AND p.service_id = fs.service_id
           AND p.status = 'approved'
         ORDER BY p.updated_at DESC
         LIMIT 1
       ) po ON TRUE
       LEFT JOIN price_sources ps ON ps.id = po.price_source_id
       WHERE fs.facility_id = $1 AND fs.is_available = TRUE
       ORDER BY s.category, s.standard_name`,
      [id]
    );

    const services = servicesRes.rows.map((row) => ({
      id: row.id,
      code: row.code,
      cghs_code: row.cghs_code,
      standard_name: row.standard_name,
      standard_name_hi: row.standard_name_hi,
      category: row.category,
      specialty: row.specialty,
      priceStatus: row.price_observation_id ? 'available' : 'unavailable',
      price: row.price_observation_id
        ? {
            id: row.price_observation_id,
            min_inr: Number(row.min_inr),
            expected_inr: Number(row.expected_inr),
            max_inr: Number(row.max_inr),
            ward_scope: row.ward_scope,
            applicability_scope: row.applicability_scope,
            evidence_level: row.evidence_level,
            source_type: row.source_type,
            source_label: row.source_label,
            checked_date: row.checked_date ? String(row.checked_date).slice(0, 10) : null,
          }
        : null,
    }));

    const availableCount = services.filter((s) => s.priceStatus === 'available').length;

    res.json({
      facility: facilityRes.rows[0],
      doctors: doctorsRes.rows,
      services,
      priceFreshnessSummary: {
        totalServices: services.length,
        pricedServices: availableCount,
        missingPriceServices: services.length - availableCount,
      },
      verifiedReviewsCount: 0,
    });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view facility records.',
    });
  }
});

// DOCTORS ROUTES (static /search BEFORE /:id)
doctorsRouter.get('/search', async (req: Request, res: Response) => {
  const parsed = DoctorSearchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid doctor search parameters' });
    return;
  }
  try {
    const data = await searchDoctorsService(parsed.data);
    res.json(data);
  } catch (err) {
    if (!handleDbError(err, res)) throw err;
  }
});

doctorsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const data = await searchDoctorsService({
      q: '',
      specialty: '',
      city: '',
      sortBy: 'name',
      verifiedOnly: true,
      includeDemo: false,
    });
    res.json(data);
  } catch (err) {
    if (!handleDbError(err, res)) throw err;
  }
});

doctorsRouter.get('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const docRes = await pool.query(
      `SELECT d.*, f.name AS facility_name, f.city AS facility_city, f.area AS facility_area
       FROM doctors d
       LEFT JOIN facilities f ON f.id = d.facility_id
       WHERE d.id = $1 AND d.verification_status = 'verified'
       LIMIT 1`,
      [id]
    );
    if (!docRes.rowCount) {
      res.status(404).json({ error: 'Verified doctor not found' });
      return;
    }
    res.json({
      doctor: docRes.rows[0],
      note: 'Specialty evidence and registration status do not imply a clinical quality ranking.',
    });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view doctor records.',
    });
  }
});
