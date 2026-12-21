import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import { getLiveFxRates } from './fx.service';

export const globalRouter = Router();

const wrap =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch((err) => {
      if (err instanceof Error && err.message.toLowerCase().includes('timeout')) {
        res.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Database connection timed out.' });
        return;
      }
      next(err);
    });
  };

const CreateEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(32),
  countryOfResidence: z.string().trim().min(2).max(80),
  nationality: z.string().trim().min(2).max(80),
  preferredLanguage: z.string().trim().min(2).max(20).default('en'),
  timeZone: z.string().trim().min(2).max(60).default('UTC'),
  specialty: z.string().trim().min(2).max(120),
  procedureName: z.string().trim().max(160).optional(),
  medicalSummary: z.string().trim().min(10).max(3000),
  previousDiagnosis: z.string().trim().max(500).optional(),
  preferredCity: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  budgetAmount: z.number().nonnegative().optional(),
  budgetCurrency: z.string().trim().min(3).max(6).default('USD'),
  accompanyingPersons: z.number().int().min(0).max(10).default(0),
  travelFlexibility: z.string().trim().max(120).optional(),
  accessibilityNeeds: z.string().trim().max(300).optional(),
  accommodationPreference: z.string().trim().max(120).optional(),
  preferredContactMethod: z.enum(['email', 'phone', 'whatsapp', 'portal']).default('email'),
  homeCountryEstimateAmount: z.number().nonnegative().optional(),
  homeCountryEstimateCurrency: z.string().trim().min(3).max(6).default('USD'),
  homeCountryEstimateSource: z.string().trim().max(200).optional(),
  selectedFacilityId: z.string().uuid().optional(),
  consentGranted: z.literal(true, {
    errorMap: () => ({ message: 'Explicit privacy & processing consent is required.' }),
  }),
});

const CASE_STATUSES = [
  'enquiry_received',
  'documents_submitted',
  'medical_review_requested',
  'awaiting_hospital_response',
  'proposals_received',
  'hospital_selected',
  'treatment_confirmed',
  'visa_in_progress',
  'travel_in_progress',
  'arrived_in_india',
  'treatment_ongoing',
  'recovery_coordination',
  'discharged',
  'fit_to_travel_pending',
  'return_arranged',
  'post_treatment_followup',
] as const;

const DEFAULT_VISA_CHECKLIST = [
  { id: 'passport', label: 'Valid passport (minimum 6 months validity from arrival)', done: false },
  { id: 'photo', label: 'Recent digital photograph meeting Indian e-Visa specs', done: false },
  { id: 'invitation', label: 'Official Medical Invitation Letter from treating Indian hospital', done: false },
  { id: 'reports', label: 'Relevant diagnostic & medical summary records', done: false },
  { id: 'attendant', label: 'Medical Attendant e-Visa application (up to 2 attendants, if needed)', done: false },
];

// GET /api/global/fx-rates (public live FX rate from Frankfurter / ECB)
globalRouter.get('/fx-rates', async (_req: Request, res: Response) => {
  const fx = await getLiveFxRates();
  res.json(fx);
});

// GET /api/global/specialties (verified non-demo facilities & specialties from PostgreSQL)
globalRouter.get('/specialties', async (_req: Request, res: Response) => {
  try {
    const facRes = await pool.query(
      `SELECT f.id, f.name, f.city, f.state, f.accreditation, f.accreditation_valid_until,
              f.international_desk_available, f.partnership_status, f.verification_status,
              f.verified_at, f.website,
              COALESCE(
                json_agg(DISTINCT jsonb_build_object(
                  'id', s.id,
                  'name', s.standard_name,
                  'specialty', s.specialty,
                  'category', s.category
                )) FILTER (WHERE s.id IS NOT NULL),
                '[]'::json
              ) AS services
       FROM facilities f
       LEFT JOIN facility_services fs ON fs.facility_id = f.id AND fs.is_available = TRUE
       LEFT JOIN services s ON s.id = fs.service_id
       WHERE f.verification_status = 'verified' AND f.is_demo_synthetic = FALSE
       GROUP BY f.id
       ORDER BY f.international_desk_available DESC, f.name ASC`
    );

    const docRes = await pool.query(
      `SELECT d.id, d.name, d.qualification, d.specialty, d.registration_no,
              d.state_medical_council, d.verification_status, d.facility_id
       FROM doctors d
       JOIN facilities f ON f.id = d.facility_id
       WHERE d.verification_status = 'verified' AND f.is_demo_synthetic = FALSE`
    );

    res.json({
      facilities: facRes.rows,
      doctors: docRes.rows,
      sourceNote:
        'Only verified, non-demo facilities and registered doctors from the SehatRoute registry are listed. Unverified listings are excluded.',
    });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      facilities: [],
      doctors: [],
      sourceNote: 'Database unavailable — verified provider list cannot be loaded.',
    });
  }
});

// POST /api/global/enquiries (public or authenticated international enquiry)
globalRouter.post(
  '/enquiries',
  validateBody(CreateEnquirySchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof CreateEnquirySchema>;
    const caseCode = `SRG-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const inserted = await client.query(
        `INSERT INTO global_cases (
          user_id, case_code, full_name, email, phone, country_of_residence, nationality,
          preferred_language, time_zone, specialty, procedure_name, medical_summary,
          previous_diagnosis, preferred_city, timeline, budget_amount, budget_currency,
          accompanying_persons, travel_flexibility, accessibility_needs, accommodation_preference,
          preferred_contact_method, home_country_estimate_amount, home_country_estimate_currency,
          home_country_estimate_source, selected_facility_id, consent_granted, status
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17,
          $18, $19, $20, $21,
          $22, $23, $24,
          $25, $26, TRUE, 'enquiry_received'
        )
        RETURNING *`,
        [
          req.user?.id ?? null,
          caseCode,
          b.fullName,
          b.email.toLowerCase(),
          b.phone,
          b.countryOfResidence,
          b.nationality,
          b.preferredLanguage,
          b.timeZone,
          b.specialty,
          b.procedureName ?? null,
          b.medicalSummary,
          b.previousDiagnosis ?? null,
          b.preferredCity ?? null,
          b.timeline ?? null,
          b.budgetAmount ?? null,
          b.budgetCurrency,
          b.accompanyingPersons,
          b.travelFlexibility ?? null,
          b.accessibilityNeeds ?? null,
          b.accommodationPreference ?? null,
          b.preferredContactMethod,
          b.homeCountryEstimateAmount ?? null,
          b.homeCountryEstimateCurrency,
          b.homeCountryEstimateSource ?? null,
          b.selectedFacilityId ?? null,
        ]
      );

      const createdCase = inserted.rows[0];

      await client.query(
        `INSERT INTO global_case_timeline (case_id, status, note, updated_by_user_id)
         VALUES ($1, 'enquiry_received', $2, $3)`,
        [
          createdCase.id,
          'International medical enquiry submitted with explicit privacy consent.',
          req.user?.id ?? null,
        ]
      );

      await client.query(
        `INSERT INTO global_visa_records (case_id, nationality, visa_type, checklist_json)
         VALUES ($1, $2, 'medical_evisa', $3::jsonb)`,
        [createdCase.id, b.nationality, JSON.stringify(DEFAULT_VISA_CHECKLIST)]
      );

      await client.query('COMMIT');

      await logAuditEvent({
        actorUserId: req.user?.id ?? null,
        actorRole: req.user?.role ?? 'guest',
        action: 'global_enquiry_created',
        resourceType: 'global_case',
        resourceId: createdCase.id,
        metadata: { caseCode, specialty: b.specialty, country: b.countryOfResidence },
        ipAddress: req.ip,
      });

      res.status(201).json({ case: createdCase });
    } catch {
      await client.query('ROLLBACK');
      res.status(500).json({ error: 'Unable to submit international enquiry.' });
    } finally {
      client.release();
    }
  }
);

// Authenticated routes below
globalRouter.use(requireAuth);

// GET /api/global/cases/mine
globalRouter.get('/cases/mine', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT gc.*, f.name AS selected_facility_name, f.city AS selected_facility_city
       FROM global_cases gc
       LEFT JOIN facilities f ON f.id = gc.selected_facility_id
       WHERE gc.user_id = $1 OR LOWER(gc.email) = LOWER($2)
       ORDER BY gc.created_at DESC`,
      [req.user!.id, req.user!.email]
    );
    res.json({ cases: result.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', cases: [] });
  }
});

// Helper to verify access to a specific global case
async function loadAuthorizedCase(caseId: string, userId: string, role: string, email: string) {
  const cRes = await pool.query(
    `SELECT gc.*, f.name AS selected_facility_name, f.city AS selected_facility_city,
            f.accreditation AS selected_facility_accreditation, f.partnership_status
     FROM global_cases gc
     LEFT JOIN facilities f ON f.id = gc.selected_facility_id
     WHERE gc.id = $1 LIMIT 1`,
    [caseId]
  );
  if (!cRes.rowCount) return { error: 404 as const };
  const row = cRes.rows[0];

  if (role === 'admin') return { row };
  if (row.user_id === userId || (email && row.email?.toLowerCase() === email.toLowerCase())) {
    return { row };
  }
  if (role === 'provider') {
    const uRes = await pool.query(`SELECT linked_facility_id FROM users WHERE id = $1 LIMIT 1`, [userId]);
    const facId = uRes.rows[0]?.linked_facility_id;
    if (facId && row.selected_facility_id === facId) {
      return { row };
    }
  }
  return { error: 403 as const };
}

// GET /api/global/cases/:id
globalRouter.get('/cases/:id', async (req: Request, res: Response) => {
  const caseId = String(req.params.id);
  const authz = await loadAuthorizedCase(caseId, req.user!.id, req.user!.role, req.user!.email);
  if ('error' in authz) {
    res.status(authz.error!).json({ error: authz.error === 404 ? 'Case not found' : 'Access denied' });
    return;
  }

  const [timelineRes, quotesRes, travelRes, visaRes, docsRes, msgsRes] = await Promise.all([
    pool.query(
      `SELECT * FROM global_case_timeline WHERE case_id = $1 ORDER BY created_at DESC`,
      [caseId]
    ),
    pool.query(
      `SELECT gq.*, f.name AS facility_name, f.city AS facility_city,
              f.accreditation, f.partnership_status
       FROM global_quotations gq
       JOIN facilities f ON f.id = gq.facility_id
       WHERE gq.case_id = $1
       ORDER BY gq.created_at DESC`,
      [caseId]
    ),
    pool.query(
      `SELECT * FROM global_travel_items WHERE case_id = $1 ORDER BY scheduled_at ASC NULLS LAST, created_at DESC`,
      [caseId]
    ),
    pool.query(`SELECT * FROM global_visa_records WHERE case_id = $1 LIMIT 1`, [caseId]),
    pool.query(
      `SELECT gcd.*, d.original_filename, d.doc_type, d.ocr_status, f.name AS facility_name
       FROM global_case_documents gcd
       JOIN documents d ON d.id = gcd.document_id
       LEFT JOIN facilities f ON f.id = gcd.shared_with_facility_id
       WHERE gcd.case_id = $1
       ORDER BY gcd.created_at DESC`,
      [caseId]
    ),
    pool.query(
      `SELECT * FROM global_case_messages WHERE case_id = $1 ORDER BY created_at ASC`,
      [caseId]
    ),
  ]);

  res.json({
    case: authz.row,
    timeline: timelineRes.rows,
    quotations: quotesRes.rows,
    travelItems: travelRes.rows,
    visa: visaRes.rows[0] ?? null,
    sharedDocuments: docsRes.rows,
    messages: msgsRes.rows,
  });
});

// POST /api/global/cases/:id/select-quotation
globalRouter.post('/cases/:id/select-quotation', async (req: Request, res: Response) => {
  const caseId = String(req.params.id);
  const quotationId = String(req.body?.quotationId ?? '');
  if (!quotationId) {
    res.status(400).json({ error: 'quotationId is required' });
    return;
  }

  const authz = await loadAuthorizedCase(caseId, req.user!.id, req.user!.role, req.user!.email);
  if ('error' in authz) {
    res.status(authz.error!).json({ error: 'Access denied' });
    return;
  }

  const qRes = await pool.query(
    `SELECT * FROM global_quotations WHERE id = $1 AND case_id = $2 LIMIT 1`,
    [quotationId, caseId]
  );
  if (!qRes.rowCount) {
    res.status(404).json({ error: 'Quotation not found' });
    return;
  }

  const facilityId = qRes.rows[0].facility_id;
  await pool.query(
    `UPDATE global_quotations SET confirmation_status = 'accepted_by_patient', updated_at = NOW() WHERE id = $1`,
    [quotationId]
  );
  await pool.query(
    `UPDATE global_cases SET selected_facility_id = $1, status = 'hospital_selected', updated_at = NOW() WHERE id = $2`,
    [facilityId, caseId]
  );
  await pool.query(
    `INSERT INTO global_case_timeline (case_id, status, note, updated_by_user_id)
     VALUES ($1, 'hospital_selected', 'Patient selected hospital quotation.', $2)`,
    [caseId, req.user!.id]
  );

  res.json({ ok: true });
});

// POST /api/global/cases/:id/documents/authorize (patient explicitly shares a private document with a hospital)
globalRouter.post('/cases/:id/documents/authorize', async (req: Request, res: Response) => {
  const caseId = String(req.params.id);
  const documentId = String(req.body?.documentId ?? '');
  const facilityId = req.body?.facilityId ? String(req.body.facilityId) : null;

  const authz = await loadAuthorizedCase(caseId, req.user!.id, req.user!.role, req.user!.email);
  if ('error' in authz) {
    res.status(authz.error!).json({ error: 'Access denied' });
    return;
  }

  const docCheck = await pool.query(
    `SELECT id FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [documentId, req.user!.id]
  );
  if (!docCheck.rowCount) {
    res.status(404).json({ error: 'Document not found in your account' });
    return;
  }

  const inserted = await pool.query(
    `INSERT INTO global_case_documents (case_id, document_id, shared_with_facility_id, authorized_by_patient)
     VALUES ($1, $2, $3, TRUE)
     ON CONFLICT (case_id, document_id, shared_with_facility_id)
     DO UPDATE SET authorized_by_patient = TRUE, revoked_at = NULL
     RETURNING *`,
    [caseId, documentId, facilityId]
  );

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'global_document_shared',
    resourceType: 'global_case_document',
    resourceId: inserted.rows[0].id,
    metadata: { caseId, documentId, facilityId },
    ipAddress: req.ip,
  });

  res.status(201).json({ share: inserted.rows[0] });
});

// POST /api/global/cases/:id/documents/:shareId/revoke
globalRouter.post('/cases/:id/documents/:shareId/revoke', async (req: Request, res: Response) => {
  const caseId = String(req.params.id);
  const shareId = String(req.params.shareId);
  const authz = await loadAuthorizedCase(caseId, req.user!.id, req.user!.role, req.user!.email);
  if ('error' in authz) {
    res.status(authz.error!).json({ error: 'Access denied' });
    return;
  }

  await pool.query(
    `UPDATE global_case_documents SET authorized_by_patient = FALSE, revoked_at = NOW()
     WHERE id = $1 AND case_id = $2`,
    [shareId, caseId]
  );
  res.json({ ok: true });
});

// PATCH /api/global/cases/:id/visa
globalRouter.patch('/cases/:id/visa', async (req: Request, res: Response) => {
  const caseId = String(req.params.id);
  const authz = await loadAuthorizedCase(caseId, req.user!.id, req.user!.role, req.user!.email);
  if ('error' in authz) {
    res.status(authz.error!).json({ error: 'Access denied' });
    return;
  }

  const { govtApplicationRef, checklist, status, hospitalInvitationStatus, notes } = req.body ?? {};
  const updated = await pool.query(
    `UPDATE global_visa_records SET
       govt_application_ref = COALESCE($1, govt_application_ref),
       checklist_json = COALESCE($2::jsonb, checklist_json),
       status = COALESCE($3, status),
       hospital_invitation_status = COALESCE($4, hospital_invitation_status),
       notes = COALESCE($5, notes),
       updated_at = NOW()
     WHERE case_id = $6
     RETURNING *`,
    [
      govtApplicationRef ?? null,
      checklist ? JSON.stringify(checklist) : null,
      status ?? null,
      hospitalInvitationStatus ?? null,
      notes ?? null,
      caseId,
    ]
  );
  res.json({ visa: updated.rows[0] });
});

// POST /api/global/cases/:id/messages
globalRouter.post('/cases/:id/messages', async (req: Request, res: Response) => {
  const caseId = String(req.params.id);
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty' });
    return;
  }

  const authz = await loadAuthorizedCase(caseId, req.user!.id, req.user!.role, req.user!.email);
  if ('error' in authz) {
    res.status(authz.error!).json({ error: 'Access denied' });
    return;
  }

  const inserted = await pool.query(
    `INSERT INTO global_case_messages (case_id, sender_user_id, sender_role, message)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [caseId, req.user!.id, req.user!.role, message]
  );
  res.status(201).json({ message: inserted.rows[0] });
});

// Provider Global Endpoints (tenant-isolated to linked_facility_id)
globalRouter.get('/provider/cases', requireRole('provider'), async (req: Request, res: Response) => {
  const uRes = await pool.query(`SELECT linked_facility_id FROM users WHERE id = $1 LIMIT 1`, [
    req.user!.id,
  ]);
  const facId = uRes.rows[0]?.linked_facility_id;
  if (!facId) {
    res.json({ cases: [], facilityId: null });
    return;
  }

  const casesRes = await pool.query(
    `SELECT gc.id, gc.case_code, gc.country_of_residence, gc.nationality, gc.specialty,
            gc.procedure_name, gc.medical_summary, gc.timeline, gc.status, gc.created_at
     FROM global_cases gc
     WHERE gc.selected_facility_id = $1
        OR gc.id IN (SELECT case_id FROM global_quotations WHERE facility_id = $1)
     ORDER BY gc.created_at DESC`,
    [facId]
  );
  res.json({ cases: casesRes.rows, facilityId: facId });
});

globalRouter.post(
  '/provider/cases/:id/quotations',
  requireRole('provider'),
  async (req: Request, res: Response) => {
    const caseId = String(req.params.id);
    const uRes = await pool.query(`SELECT linked_facility_id FROM users WHERE id = $1 LIMIT 1`, [
      req.user!.id,
    ]);
    const facId = uRes.rows[0]?.linked_facility_id;
    if (!facId) {
      res.status(403).json({ error: 'Provider account has no linked facility.' });
      return;
    }

    const b = req.body ?? {};
    const inserted = await pool.query(
      `INSERT INTO global_quotations (
        case_id, facility_id, specialist_name, procedure_name, treatment_plan,
        hospital_charges_inr, diagnostics_inr, medications_inr, consumables_inr, taxes_inr,
        room_category, stay_days, included_services, excluded_services, validity_date,
        confirmation_status, created_by_user_id
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        'hospital_confirmed', $16
      )
      RETURNING *`,
      [
        caseId,
        facId,
        b.specialistName ?? null,
        b.procedureName || 'Treatment Proposal',
        b.treatmentPlan ?? null,
        Number(b.hospitalChargesInr || 0),
        Number(b.diagnosticsInr || 0),
        Number(b.medicationsInr || 0),
        Number(b.consumablesInr || 0),
        Number(b.taxesInr || 0),
        b.roomCategory ?? null,
        b.stayDays ? Number(b.stayDays) : null,
        b.includedServices ?? null,
        b.excludedServices ?? null,
        b.validityDate || null,
        req.user!.id,
      ]
    );
    res.status(201).json({ quotation: inserted.rows[0] });
  }
);

// Admin / Global Operations Endpoints
globalRouter.get('/admin/cases', requireRole('admin'), wrap(async (_req: Request, res: Response) => {
  const [casesRes, statsRes, quoteTotalsRes] = await Promise.all([
    pool.query(
      `SELECT gc.*, f.name AS selected_facility_name, f.city AS selected_facility_city
       FROM global_cases gc
       LEFT JOIN facilities f ON f.id = gc.selected_facility_id
       ORDER BY gc.created_at DESC`
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total_enquiries,
              COUNT(*) FILTER (WHERE status NOT IN ('discharged', 'post_treatment_followup'))::int AS active_cases,
              COUNT(*) FILTER (WHERE selected_facility_id IS NOT NULL)::int AS hospital_selected_count
       FROM global_cases`
    ),
    pool.query(
      `SELECT COALESCE(SUM(hospital_charges_inr + diagnostics_inr + medications_inr + consumables_inr + taxes_inr), 0)::numeric AS total_hospital_charges_inr,
              COALESCE(SUM(sehatroute_fee_inr), 0)::numeric AS total_sehatroute_fees_inr,
              COALESCE(SUM(flights_estimate_inr + accommodation_estimate_inr + transfers_estimate_inr + other_expenses_inr), 0)::numeric AS total_third_party_inr
       FROM global_quotations
       WHERE confirmation_status IN ('hospital_confirmed', 'accepted_by_patient')`
    ),
  ]);

  res.json({
    cases: casesRes.rows,
    analytics: {
      ...(statsRes.rows[0] ?? { total_enquiries: 0, active_cases: 0, hospital_selected_count: 0 }),
      ...(quoteTotalsRes.rows[0] ?? {}),
    },
  });
}));

globalRouter.patch(
  '/admin/cases/:id/status',
  requireRole('admin'),
  async (req: Request, res: Response) => {
    const caseId = String(req.params.id);
    const status = String(req.body?.status ?? '');
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!(CASE_STATUSES as readonly string[]).includes(status)) {
      res.status(400).json({ error: 'Invalid case status' });
      return;
    }

    await pool.query(`UPDATE global_cases SET status = $1, updated_at = NOW() WHERE id = $2`, [
      status,
      caseId,
    ]);
    await pool.query(
      `INSERT INTO global_case_timeline (case_id, status, note, updated_by_user_id)
       VALUES ($1, $2, $3, $4)`,
      [caseId, status, note || `Status updated to ${status}`, req.user!.id]
    );
    res.json({ ok: true });
  }
);

globalRouter.post(
  '/admin/cases/:id/travel',
  requireRole('admin'),
  async (req: Request, res: Response) => {
    const caseId = String(req.params.id);
    const b = req.body ?? {};
    const inserted = await pool.query(
      `INSERT INTO global_travel_items (
        case_id, category, title, provider_or_vendor, booking_reference,
        status, scheduled_at, amount_inr, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        caseId,
        b.category || 'concierge',
        b.title || 'Coordination Item',
        b.providerOrVendor ?? null,
        b.bookingReference ?? null,
        b.status || 'pending',
        b.scheduledAt || null,
        b.amountInr ? Number(b.amountInr) : null,
        b.notes ?? null,
      ]
    );
    res.status(201).json({ travelItem: inserted.rows[0] });
  }
);

globalRouter.post(
  '/admin/cases/:id/quotations',
  requireRole('admin'),
  async (req: Request, res: Response) => {
    const caseId = String(req.params.id);
    const b = req.body ?? {};
    if (!b.facilityId) {
      res.status(400).json({ error: 'facilityId is required' });
      return;
    }
    const inserted = await pool.query(
      `INSERT INTO global_quotations (
        case_id, facility_id, specialist_name, procedure_name, treatment_plan,
        hospital_charges_inr, diagnostics_inr, medications_inr, consumables_inr, taxes_inr,
        sehatroute_fee_inr, flights_estimate_inr, accommodation_estimate_inr,
        transfers_estimate_inr, other_expenses_inr, room_category, stay_days,
        validity_date, confirmation_status, created_by_user_id
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17,
        $18, $19, $20
      )
      RETURNING *`,
      [
        caseId,
        b.facilityId,
        b.specialistName ?? null,
        b.procedureName || 'Treatment Proposal',
        b.treatmentPlan ?? null,
        Number(b.hospitalChargesInr || 0),
        Number(b.diagnosticsInr || 0),
        Number(b.medicationsInr || 0),
        Number(b.consumablesInr || 0),
        Number(b.taxesInr || 0),
        Number(b.sehatrouteFeeInr || 0),
        Number(b.flightsEstimateInr || 0),
        Number(b.accommodationEstimateInr || 0),
        Number(b.transfersEstimateInr || 0),
        Number(b.otherExpensesInr || 0),
        b.roomCategory ?? null,
        b.stayDays ? Number(b.stayDays) : null,
        b.validityDate || null,
        b.confirmationStatus || 'provisional',
        req.user!.id,
      ]
    );
    res.status(201).json({ quotation: inserted.rows[0] });
  }
);
