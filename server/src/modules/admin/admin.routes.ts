import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

const createFacilitySchema = z.object({
  name: z.string().trim().min(2).max(200),
  facility_type: z.enum(['hospital', 'clinic', 'diagnostic_center']),
  abdm_hfr_id: z.string().trim().max(100).optional().nullable(),
  address_line: z.string().trim().min(3).max(240),
  area: z.string().trim().max(120).optional().nullable(),
  city: z.string().trim().min(2).max(80).default('Indore'),
  state: z.string().trim().min(2).max(80).default('Madhya Pradesh'),
  pincode: z.string().trim().max(12).optional().nullable(),
  city_tier: z.enum(['X', 'Y', 'Z']).default('Y'),
  phone: z.string().trim().max(40).optional().nullable(),
  accreditation: z.enum(['nabh_nabl', 'non_nabh', 'super_specialty', 'unknown']).default('unknown'),
  pmjay_empaneled: z.boolean().default(false),
  emergency_24x7: z.boolean().default(false),
  is_demo_synthetic: z.boolean().default(true),
  verification_status: z.enum(['verified', 'pending', 'rejected', 'needs_refresh']).default('pending'),
});

const patchFacilitySchema = z.object({
  verification_status: z.enum(['verified', 'pending', 'rejected', 'needs_refresh']).optional(),
  accreditation: z.enum(['nabh_nabl', 'non_nabh', 'super_specialty', 'unknown']).optional(),
  pmjay_empaneled: z.boolean().optional(),
  emergency_24x7: z.boolean().optional(),
  phone: z.string().trim().max(40).optional().nullable(),
});

const createDoctorSchema = z.object({
  facility_id: z.string().uuid().optional().nullable(),
  full_name: z.string().trim().min(2).max(160),
  registration_no: z.string().trim().min(2).max(80),
  state_medical_council: z.string().trim().min(2).max(120),
  qualification: z.string().trim().min(2).max(160),
  specialty: z.string().trim().min(2).max(120),
  specialty_evidence: z.enum(['provider_confirmed', 'nmr_pending', 'self_declared']).default('nmr_pending'),
  is_demo_synthetic: z.boolean().default(true),
  verification_status: z.enum(['verified', 'pending', 'rejected', 'needs_refresh']).default('pending'),
});

const verifyDoctorSchema = z.object({
  verification_status: z.enum(['verified', 'pending', 'rejected', 'needs_refresh']),
  specialty_evidence: z.enum(['provider_confirmed', 'nmr_pending', 'self_declared']).optional(),
});

const createPriceSchema = z
  .object({
    facility_id: z.string().uuid().nullable().optional(),
    service_id: z.string().uuid(),
    price_source_id: z.string().uuid(),
    city_tier: z.enum(['X', 'Y', 'Z']).default('Y'),
    min_inr: z.coerce.number().nonnegative(),
    expected_inr: z.coerce.number().nonnegative(),
    max_inr: z.coerce.number().nonnegative(),
    ward_scope: z.enum(['general', 'semi_private', 'private', 'uniform']).default('semi_private'),
    applicability_scope: z.string().trim().min(3).max(240),
    evidence_level: z.enum(['high', 'medium', 'low']).default('medium'),
    status: z.enum(['approved', 'pending', 'outdated', 'rejected']).default('approved'),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.min_inr <= d.expected_inr && d.expected_inr <= d.max_inr, {
    message: 'min_inr <= expected_inr <= max_inr is required',
  });

const patchPriceSchema = z.object({
  status: z.enum(['approved', 'pending', 'outdated', 'rejected']).optional(),
  min_inr: z.coerce.number().nonnegative().optional(),
  expected_inr: z.coerce.number().nonnegative().optional(),
  max_inr: z.coerce.number().nonnegative().optional(),
  notes: z.string().trim().max(500).optional(),
});

adminRouter.get('/overview', async (_req: Request, res: Response) => {
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM facilities WHERE verification_status = 'verified') AS verified_facilities,
      (SELECT COUNT(*)::int FROM facilities WHERE verification_status IN ('pending', 'needs_refresh')) AS pending_facilities,
      (SELECT COUNT(*)::int FROM doctors WHERE verification_status IN ('pending', 'needs_refresh')) AS pending_doctors,
      (SELECT COUNT(*)::int FROM price_observations WHERE status = 'approved') AS approved_prices,
      (SELECT COUNT(*)::int FROM price_observations WHERE status = 'pending') AS pending_prices,
      (SELECT COUNT(*)::int FROM price_observations WHERE status = 'outdated') AS outdated_prices,
      (SELECT COUNT(*)::int FROM price_observations WHERE status = 'rejected') AS rejected_prices,
      (SELECT COUNT(*)::int FROM services) AS services_count,
      (SELECT COUNT(*)::int FROM audit_logs) AS audit_events_count
  `);
  res.json({ overview: result.rows[0] });
});

// Facilities CRUD & Verification
adminRouter.get('/facilities', async (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const params: unknown[] = [];
  let where = '';
  if (status && status !== 'all') {
    params.push(status);
    where = 'WHERE verification_status = $1';
  }
  const result = await pool.query(
    `SELECT * FROM facilities ${where} ORDER BY created_at DESC`,
    params
  );
  res.json({ facilities: result.rows });
});

adminRouter.post(
  '/facilities',
  validateBody(createFacilitySchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof createFacilitySchema>;
    const inserted = await pool.query(
      `INSERT INTO facilities
        (is_demo_synthetic, name, facility_type, abdm_hfr_id, address_line, area, city, state,
         pincode, city_tier, phone, accreditation, nabh_accredited, pmjay_empaneled,
         emergency_24x7, verification_status, verified_at, verified_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
               CASE WHEN $16 = 'verified' THEN NOW() ELSE NULL END,
               CASE WHEN $16 = 'verified' THEN $17::uuid ELSE NULL END)
       RETURNING *`,
      [
        b.is_demo_synthetic,
        b.name,
        b.facility_type,
        b.abdm_hfr_id || null,
        b.address_line,
        b.area || null,
        b.city,
        b.state,
        b.pincode || null,
        b.city_tier,
        b.phone || null,
        b.accreditation,
        b.accreditation === 'nabh_nabl' || b.accreditation === 'super_specialty',
        b.pmjay_empaneled,
        b.emergency_24x7,
        b.verification_status,
        req.user!.id,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.facility_created',
      resourceType: 'facility',
      resourceId: inserted.rows[0].id,
      metadata: { name: b.name, status: b.verification_status },
      ipAddress: req.ip,
    });

    res.status(201).json({ facility: inserted.rows[0] });
  }
);

adminRouter.patch(
  '/facilities/:id',
  validateBody(patchFacilitySchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof patchFacilitySchema>;

    const updated = await pool.query(
      `UPDATE facilities SET
         verification_status = COALESCE($1, verification_status),
         accreditation = COALESCE($2, accreditation),
         pmjay_empaneled = COALESCE($3, pmjay_empaneled),
         emergency_24x7 = COALESCE($4, emergency_24x7),
         phone = COALESCE($5, phone),
         verified_at = CASE WHEN $1 = 'verified' THEN NOW() ELSE verified_at END,
         verified_by = CASE WHEN $1 = 'verified' THEN $6::uuid ELSE verified_by END,
         updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        b.verification_status ?? null,
        b.accreditation ?? null,
        b.pmjay_empaneled ?? null,
        b.emergency_24x7 ?? null,
        b.phone ?? null,
        req.user!.id,
        id,
      ]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'Facility not found' });
      return;
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.facility_updated',
      resourceType: 'facility',
      resourceId: id,
      metadata: b,
      ipAddress: req.ip,
    });

    res.json({ facility: updated.rows[0] });
  }
);

// Doctors CRUD & Verification
adminRouter.get('/doctors', async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT d.*, f.name AS facility_name
     FROM doctors d
     LEFT JOIN facilities f ON f.id = d.facility_id
     ORDER BY d.created_at DESC`
  );
  res.json({ doctors: result.rows });
});

adminRouter.post(
  '/doctors',
  validateBody(createDoctorSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof createDoctorSchema>;
    const inserted = await pool.query(
      `INSERT INTO doctors
        (is_demo_synthetic, facility_id, full_name, registration_no, state_medical_council,
         qualification, specialty, specialty_evidence, verification_status, verified_at, verified_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               CASE WHEN $9 = 'verified' THEN NOW() ELSE NULL END,
               CASE WHEN $9 = 'verified' THEN $10::uuid ELSE NULL END)
       RETURNING *`,
      [
        b.is_demo_synthetic,
        b.facility_id || null,
        b.full_name,
        b.registration_no,
        b.state_medical_council,
        b.qualification,
        b.specialty,
        b.specialty_evidence,
        b.verification_status,
        req.user!.id,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.doctor_created',
      resourceType: 'doctor',
      resourceId: inserted.rows[0].id,
      metadata: { full_name: b.full_name, registration_no: b.registration_no },
      ipAddress: req.ip,
    });

    res.status(201).json({ doctor: inserted.rows[0] });
  }
);

adminRouter.patch(
  '/doctors/:id/verify',
  validateBody(verifyDoctorSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof verifyDoctorSchema>;

    const updated = await pool.query(
      `UPDATE doctors SET
         verification_status = $1,
         specialty_evidence = COALESCE($2, specialty_evidence),
         verified_at = CASE WHEN $1 = 'verified' THEN NOW() ELSE verified_at END,
         verified_by = CASE WHEN $1 = 'verified' THEN $3::uuid ELSE verified_by END,
         updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [b.verification_status, b.specialty_evidence ?? null, req.user!.id, id]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'Doctor not found' });
      return;
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.doctor_verified',
      resourceType: 'doctor',
      resourceId: id,
      metadata: b,
      ipAddress: req.ip,
    });

    res.json({ doctor: updated.rows[0] });
  }
);

// Prices Moderation & CGHS Benchmarks
adminRouter.get('/prices', async (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const sourceType = typeof req.query.source_type === 'string' ? req.query.source_type : '';
  const facilityId = typeof req.query.facility_id === 'string' ? req.query.facility_id : '';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && status !== 'all') {
    params.push(status);
    conditions.push(`po.status = $${params.length}`);
  }
  if (sourceType && sourceType !== 'all') {
    params.push(sourceType);
    conditions.push(`ps.source_type = $${params.length}`);
  }
  if (facilityId) {
    params.push(facilityId);
    conditions.push(`po.facility_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT
       po.*,
       s.code AS service_code, s.cghs_code, s.standard_name AS service_name, s.category,
       f.name AS facility_name, f.is_demo_synthetic AS facility_is_demo,
       ps.source_type, ps.source_label, ps.checked_date
     FROM price_observations po
     JOIN services s ON s.id = po.service_id
     JOIN price_sources ps ON ps.id = po.price_source_id
     LEFT JOIN facilities f ON f.id = po.facility_id
     ${where}
     ORDER BY
       CASE po.status WHEN 'pending' THEN 1 WHEN 'outdated' THEN 2 WHEN 'approved' THEN 3 ELSE 4 END,
       po.updated_at DESC`,
    params
  );

  res.json({ prices: result.rows });
});

adminRouter.post(
  '/prices',
  validateBody(createPriceSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof createPriceSchema>;
    const inserted = await pool.query(
      `INSERT INTO price_observations
        (facility_id, service_id, price_source_id, city_tier, min_inr, expected_inr, max_inr,
         ward_scope, applicability_scope, evidence_level, status, submitted_by, verified_by, verified_at, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
               CASE WHEN $11 = 'approved' THEN $12::uuid ELSE NULL END,
               CASE WHEN $11 = 'approved' THEN NOW() ELSE NULL END,
               $13)
       RETURNING *`,
      [
        b.facility_id ?? null,
        b.service_id,
        b.price_source_id,
        b.city_tier,
        b.min_inr,
        b.expected_inr,
        b.max_inr,
        b.ward_scope,
        b.applicability_scope,
        b.evidence_level,
        b.status,
        req.user!.id,
        b.notes ?? null,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.price_created',
      resourceType: 'price_observation',
      resourceId: inserted.rows[0].id,
      metadata: { service_id: b.service_id, status: b.status, expected_inr: b.expected_inr },
      ipAddress: req.ip,
    });

    res.status(201).json({ price: inserted.rows[0] });
  }
);

adminRouter.patch(
  '/prices/:id',
  validateBody(patchPriceSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof patchPriceSchema>;

    const updated = await pool.query(
      `UPDATE price_observations SET
         status = COALESCE($1, status),
         min_inr = COALESCE($2, min_inr),
         expected_inr = COALESCE($3, expected_inr),
         max_inr = COALESCE($4, max_inr),
         notes = COALESCE($5, notes),
         reviewed_by_user_id = $6,
         reviewed_at = NOW(),
         verified_at = CASE WHEN $1 = 'approved' THEN NOW() ELSE verified_at END,
         updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        b.status ?? null,
        b.min_inr ?? null,
        b.expected_inr ?? null,
        b.max_inr ?? null,
        b.notes ?? null,
        req.user!.id,
        id,
      ]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'Price observation not found' });
      return;
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.price_moderated',
      resourceType: 'price_observation',
      resourceId: id,
      metadata: b,
      ipAddress: req.ip,
    });

    res.json({ price: updated.rows[0] });
  }
);

adminRouter.get('/sources', async (_req: Request, res: Response) => {
  const result = await pool.query('SELECT * FROM price_sources ORDER BY checked_date DESC');
  res.json({ sources: result.rows });
});

adminRouter.get('/services', async (_req: Request, res: Response) => {
  const result = await pool.query('SELECT * FROM services ORDER BY category, standard_name');
  res.json({ services: result.rows });
});

adminRouter.get('/audit-logs', async (req: Request, res: Response) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  const result = await pool.query(
    `SELECT
       a.id, a.actor_user_id, a.actor_role, a.action,
       a.resource_type, a.resource_id, a.metadata_json, a.ip_address, a.created_at,
       u.full_name AS actor_name, u.email AS actor_email
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_user_id
     ORDER BY a.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  res.json({ auditLogs: result.rows });
});

// ============================================================================
// Schemes & NGOs Verification Management
// ============================================================================

const createSchemeSchema = z.object({
  code: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(160),
  jurisdiction: z.enum(['central', 'state']).default('central'),
  state_name: z.string().trim().max(80).optional().nullable(),
  category: z.enum(['health_cover', 'critical_illness_grant', 'relief_fund']).default('health_cover'),
  max_cover_inr: z.coerce.number().nonnegative().optional().nullable(),
  cover_scope_summary: z.string().trim().min(5).max(1200),
  official_url: z.string().trim().max(255).optional().nullable(),
  helpline: z.string().trim().max(120).optional().nullable(),
  verification_status: z.enum(['verified', 'pending', 'needs_refresh', 'archived']).default('pending'),
});

const patchSchemeSchema = z.object({
  verification_status: z.enum(['verified', 'pending', 'needs_refresh', 'archived']).optional(),
  max_cover_inr: z.coerce.number().nonnegative().optional().nullable(),
  official_url: z.string().trim().max(255).optional().nullable(),
  last_checked_date: z.string().trim().optional(),
});

const createNgoSchema = z.object({
  org_name: z.string().trim().min(2).max(200),
  programme_name: z.string().trim().min(2).max(200).optional(),
  is_demo_synthetic: z.boolean().default(true),
  city: z.string().trim().max(80).default('Indore'),
  state_name: z.string().trim().max(80).default('Madhya Pradesh'),
  assistance_type: z
    .enum(['financial_aid', 'diagnostics_support', 'medicines_support', 'patient_navigation', 'accommodation'])
    .default('financial_aid'),
  conditions_supported: z.string().trim().max(400).optional().nullable(),
  eligibility_conditions: z.string().trim().max(400).optional().nullable(),
  contact_info: z.string().trim().max(200).optional().nullable(),
  official_url: z.string().trim().max(255).optional().nullable(),
  verification_status: z.enum(['verified', 'pending', 'needs_refresh', 'rejected']).default('pending'),
});

const patchNgoSchema = z.object({
  verification_status: z.enum(['verified', 'pending', 'needs_refresh', 'rejected']).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

adminRouter.get('/schemes', async (_req: Request, res: Response) => {
  const result = await pool.query(`SELECT * FROM schemes ORDER BY jurisdiction, name`);
  res.json({ schemes: result.rows });
});

adminRouter.post(
  '/schemes',
  validateBody(createSchemeSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof createSchemeSchema>;
    const inserted = await pool.query(
      `INSERT INTO schemes
        (code, name, level, jurisdiction, state_name, category, summary, cover_scope_summary,
         coverage_limit_inr, max_cover_inr, official_url, helpline, verification_status,
         last_checked_date, verified_by)
       VALUES ($1, $2, $3, $3, $4, $5, $6, $6, $7, $7, $8, $9, $10, CURRENT_DATE,
               CASE WHEN $10 = 'verified' THEN $11::uuid ELSE NULL END)
       RETURNING *`,
      [
        b.code,
        b.name,
        b.jurisdiction,
        b.state_name ?? null,
        b.category,
        b.cover_scope_summary,
        b.max_cover_inr ?? null,
        b.official_url ?? null,
        b.helpline ?? null,
        b.verification_status,
        req.user!.id,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.scheme_created',
      resourceType: 'scheme',
      resourceId: inserted.rows[0].id,
      metadata: { code: b.code, status: b.verification_status },
      ipAddress: req.ip,
    });

    res.status(201).json({ scheme: inserted.rows[0] });
  }
);

adminRouter.patch(
  '/schemes/:id',
  validateBody(patchSchemeSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof patchSchemeSchema>;
    const updated = await pool.query(
      `UPDATE schemes SET
         verification_status = COALESCE($1, verification_status),
         max_cover_inr = COALESCE($2, max_cover_inr),
         official_url = COALESCE($3, official_url),
         last_checked_date = COALESCE($4::date, CURRENT_DATE),
         verified_by = CASE WHEN $1 = 'verified' THEN $5::uuid ELSE verified_by END,
         updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        b.verification_status ?? null,
        b.max_cover_inr ?? null,
        b.official_url ?? null,
        b.last_checked_date ?? null,
        req.user!.id,
        id,
      ]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'Scheme not found' });
      return;
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.scheme_updated',
      resourceType: 'scheme',
      resourceId: id,
      metadata: b,
      ipAddress: req.ip,
    });

    res.json({ scheme: updated.rows[0] });
  }
);

adminRouter.get('/ngos', async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT * FROM ngo_programmes ORDER BY created_at DESC`
  );
  res.json({ ngos: result.rows });
});

adminRouter.post(
  '/ngos',
  validateBody(createNgoSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof createNgoSchema>;
    const inserted = await pool.query(
      `INSERT INTO ngo_programmes
        (organization_name, org_name, programme_name, is_demo_synthetic, city, state_name,
         support_type, assistance_type, conditions_supported, eligibility_conditions,
         contact_info, official_url, verification_status, last_confirmed_at, verified_by)
       VALUES ($1, $1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, $11,
               CASE WHEN $11 = 'verified' THEN NOW() ELSE NULL END,
               CASE WHEN $11 = 'verified' THEN $12::uuid ELSE NULL END)
       RETURNING *`,
      [
        b.org_name,
        b.programme_name || b.org_name,
        b.is_demo_synthetic,
        b.city,
        b.state_name,
        b.assistance_type,
        b.conditions_supported ?? null,
        b.eligibility_conditions ?? null,
        b.contact_info ?? null,
        b.official_url ?? null,
        b.verification_status,
        req.user!.id,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.ngo_created',
      resourceType: 'ngo_programme',
      resourceId: inserted.rows[0].id,
      metadata: { org_name: b.org_name, status: b.verification_status },
      ipAddress: req.ip,
    });

    res.status(201).json({ ngo: inserted.rows[0] });
  }
);

adminRouter.patch(
  '/ngos/:id',
  validateBody(patchNgoSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof patchNgoSchema>;

    const updated = await pool.query(
      `UPDATE ngo_programmes SET
         verification_status = COALESCE($1, verification_status),
         notes = COALESCE($2, notes),
         last_confirmed_at = CASE WHEN $1 = 'verified' THEN NOW() ELSE last_confirmed_at END,
         verified_by = CASE WHEN $1 = 'verified' THEN $3::uuid ELSE verified_by END,
         updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [b.verification_status ?? null, b.notes ?? null, req.user!.id, id]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'NGO record not found' });
      return;
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.ngo_updated',
      resourceType: 'ngo_programme',
      resourceId: id,
      metadata: b,
      ipAddress: req.ip,
    });

    res.json({ ngo: updated.rows[0] });
  }
);

// ============================================================================
// Blood Banks, Verified Reviews & Multi-City Expansion
// ============================================================================

const createBloodBankSchema = z.object({
  name: z.string().trim().min(2).max(200),
  city: z.string().trim().min(2).max(80).default('Indore'),
  state_name: z.string().trim().min(2).max(80).default('Madhya Pradesh'),
  address: z.string().trim().max(240).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  is_demo_synthetic: z.boolean().default(true),
  verification_status: z.enum(['verified', 'pending', 'needs_refresh', 'rejected']).default('pending'),
});

const patchBloodBankSchema = z.object({
  verification_status: z.enum(['verified', 'pending', 'needs_refresh', 'rejected']),
});

const patchReviewSchema = z.object({
  moderation_status: z.enum(['approved', 'rejected', 'flagged']),
  moderation_note: z.string().trim().max(300).optional().nullable(),
});

adminRouter.get('/blood-banks', async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT * FROM blood_bank_records ORDER BY created_at DESC`
  );
  res.json({ bloodBanks: result.rows });
});

adminRouter.post(
  '/blood-banks',
  validateBody(createBloodBankSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof createBloodBankSchema>;
    const inserted = await pool.query(
      `INSERT INTO blood_bank_records
        (bank_name, name, is_demo_synthetic, city, district, state, state_name, city_tier,
         address, phone, blood_group, units_available, source_label, source_name,
         verification_status, last_updated_at, verified_by)
       VALUES ($1, $1, $2, $3, $3, $4, $4, 'Y', $5, $6, 'ALL', 0,
               'Admin Verified Directory', 'Admin Verified Directory', $7,
               CASE WHEN $7 = 'verified' THEN NOW() ELSE NULL END,
               CASE WHEN $7 = 'verified' THEN $8::uuid ELSE NULL END)
       RETURNING *`,
      [
        b.name,
        b.is_demo_synthetic,
        b.city,
        b.state_name,
        b.address ?? null,
        b.phone ?? 'Verify directly on eRaktKosh',
        b.verification_status,
        req.user!.id,
      ]
    );
    res.status(201).json({ bloodBank: inserted.rows[0] });
  }
);

adminRouter.patch(
  '/blood-banks/:id',
  validateBody(patchBloodBankSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { verification_status } = req.body as z.infer<typeof patchBloodBankSchema>;
    const updated = await pool.query(
      `UPDATE blood_bank_records SET
         verification_status = $1,
         last_updated_at = CASE WHEN $1 = 'verified' THEN NOW() ELSE last_updated_at END,
         verified_by = CASE WHEN $1 = 'verified' THEN $2::uuid ELSE verified_by END,
         updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [verification_status, req.user!.id, id]
    );
    if (!updated.rowCount) {
      res.status(404).json({ error: 'Blood bank record not found' });
      return;
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.blood_bank_moderated',
      resourceType: 'blood_bank',
      resourceId: id,
      metadata: { verification_status },
      ipAddress: req.ip,
    });

    res.json({ bloodBank: updated.rows[0] });
  }
);

adminRouter.get('/reviews', async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT
       r.*,
       f.name AS facility_name,
       d.full_name AS doctor_name,
       u.full_name AS patient_name
     FROM reviews r
     LEFT JOIN facilities f ON f.id = r.facility_id
     LEFT JOIN doctors d ON d.id = r.doctor_id
     JOIN users u ON u.id = r.patient_user_id
     ORDER BY CASE r.moderation_status WHEN 'pending' THEN 1 ELSE 2 END, r.created_at DESC`
  );
  res.json({ reviews: result.rows });
});

adminRouter.patch(
  '/reviews/:id',
  validateBody(patchReviewSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof patchReviewSchema>;
    const updated = await pool.query(
      `UPDATE reviews SET
         moderation_status = $1,
         moderation_note = COALESCE($2, moderation_note),
         moderated_by = $3,
         moderated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [b.moderation_status, b.moderation_note ?? null, req.user!.id, id]
    );
    if (!updated.rowCount) {
      res.status(404).json({ error: 'Review not found' });
      return;
    }

    const rev = updated.rows[0];
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
       VALUES ($1, 'review_moderated', $2, $3, 'review', $4, $4)`,
      [
        rev.patient_user_id,
        `Verified Review ${b.moderation_status}`,
        `Your verified-visit review was ${b.moderation_status} by moderation.`,
        `/app/providers/${rev.facility_id}`,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'admin',
      action: 'admin.review_moderated',
      resourceType: 'review',
      resourceId: id,
      metadata: b,
      ipAddress: req.ip,
    });

    res.json({ review: rev });
  }
);

adminRouter.get('/cities', async (_req: Request, res: Response) => {
  const result = await pool.query(`
    SELECT
      city,
      state,
      city_tier,
      COUNT(*) FILTER (WHERE verification_status = 'verified')::int AS verified_count,
      COUNT(*) FILTER (WHERE verification_status = 'pending')::int AS pending_count,
      COUNT(*) FILTER (WHERE verification_status = 'needs_refresh')::int AS needs_refresh_count,
      COUNT(*)::int AS total_count
    FROM facilities
    GROUP BY city, state, city_tier
    ORDER BY verified_count DESC, city ASC
  `);
  res.json({ cities: result.rows });
});
