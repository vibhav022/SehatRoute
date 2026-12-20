import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import { privateStorage, sanitizeDisplayFilename } from '../../services/storage';
import { ProviderSlotCreateSchema } from '../consults/consultRules';

export const providerRouter = Router();

providerRouter.use(requireAuth, requireRole('provider'));

const updateFacilitySchema = z.object({
  phone: z.string().trim().max(40).optional().nullable(),
  website: z.string().trim().max(255).optional().nullable(),
  emergency_24x7: z.boolean().optional(),
  pmjay_empaneled: z.boolean().optional(),
  cghs_empaneled: z.boolean().optional(),
});

const submitPriceSchema = z
  .object({
    service_id: z.string().uuid(),
    min_inr: z.coerce.number().nonnegative(),
    expected_inr: z.coerce.number().nonnegative(),
    max_inr: z.coerce.number().nonnegative(),
    ward_scope: z.enum(['general', 'semi_private', 'private', 'uniform']).default('semi_private'),
    applicability_scope: z.string().trim().min(3).max(240),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.min_inr <= d.expected_inr && d.expected_inr <= d.max_inr, {
    message: 'Price range must satisfy min_inr <= expected_inr <= max_inr',
  });

function getLinkedFacilityId(req: Request, res: Response): string | null {
  const facilityId = req.user?.linked_facility_id ?? null;
  if (!facilityId) {
    res.status(400).json({ error: 'No facility linked to this provider account' });
    return null;
  }
  return facilityId;
}

providerRouter.get('/overview', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;

  const facilityRes = await pool.query(
    `SELECT id, name, is_demo_synthetic, city, area, facility_type,
            abdm_hfr_id, verification_status, accreditation,
            emergency_24x7, pmjay_empaneled, cghs_empaneled
     FROM facilities WHERE id = $1`,
    [facilityId]
  );

  const countsRes = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM facility_services WHERE facility_id = $1 AND is_available = TRUE) AS services_count,
       (SELECT COUNT(*)::int FROM price_observations WHERE facility_id = $1 AND status = 'approved') AS approved_prices,
       (SELECT COUNT(*)::int FROM price_observations WHERE facility_id = $1 AND status = 'pending') AS pending_prices,
       (SELECT COUNT(*)::int FROM price_observations WHERE facility_id = $1 AND status = 'outdated') AS outdated_prices`,
    [facilityId]
  );

  res.json({
    facility: facilityRes.rows[0] ?? null,
    counts: countsRes.rows[0],
  });
});

providerRouter.get('/facility', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;

  const result = await pool.query('SELECT * FROM facilities WHERE id = $1', [facilityId]);
  if (!result.rowCount) {
    res.status(404).json({ error: 'Facility not found' });
    return;
  }
  res.json({ facility: result.rows[0] });
});

providerRouter.patch(
  '/facility',
  validateBody(updateFacilitySchema),
  async (req: Request, res: Response) => {
    const facilityId = getLinkedFacilityId(req, res);
    if (!facilityId) return;

    const body = req.body as z.infer<typeof updateFacilitySchema>;

    const updated = await pool.query(
      `UPDATE facilities SET
         phone = COALESCE($1, phone),
         website = COALESCE($2, website),
         emergency_24x7 = COALESCE($3, emergency_24x7),
         pmjay_empaneled = COALESCE($4, pmjay_empaneled),
         cghs_empaneled = COALESCE($5, cghs_empaneled),
         verification_status = 'needs_refresh',
         updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        body.phone ?? null,
        body.website ?? null,
        body.emergency_24x7 ?? null,
        body.pmjay_empaneled ?? null,
        body.cghs_empaneled ?? null,
        facilityId,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'provider',
      action: 'provider.facility_updated',
      resourceType: 'facility',
      resourceId: facilityId,
      metadata: { updatedFields: Object.keys(body), newStatus: 'needs_refresh' },
      ipAddress: req.ip,
    });

    res.json({ facility: updated.rows[0] });
  }
);

providerRouter.get('/catalog', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;

  const result = await pool.query(
    `SELECT
       s.id AS service_id, s.code, s.cghs_code, s.standard_name, s.standard_name_hi,
       s.category, s.specialty,
       po.id AS price_id, po.min_inr, po.expected_inr, po.max_inr,
       po.ward_scope, po.applicability_scope, po.evidence_level,
       po.status AS price_status, po.updated_at AS price_updated_at,
       ps.source_type, ps.source_label
     FROM facility_services fs
     JOIN services s ON s.id = fs.service_id
     LEFT JOIN LATERAL (
       SELECT * FROM price_observations p
       WHERE p.facility_id = fs.facility_id AND p.service_id = fs.service_id
       ORDER BY p.updated_at DESC
       LIMIT 1
     ) po ON TRUE
     LEFT JOIN price_sources ps ON ps.id = po.price_source_id
     WHERE fs.facility_id = $1 AND fs.is_available = TRUE
     ORDER BY s.category, s.standard_name`,
    [facilityId]
  );

  res.json({ catalog: result.rows });
});

providerRouter.post(
  '/prices',
  validateBody(submitPriceSchema),
  async (req: Request, res: Response) => {
    const facilityId = getLinkedFacilityId(req, res);
    if (!facilityId) return;

    const body = req.body as z.infer<typeof submitPriceSchema>;

    // Ensure direct_quotation or published_price source exists
    let sourceRes = await pool.query(
      `SELECT id FROM price_sources WHERE source_type = 'direct_quotation' LIMIT 1`
    );
    if (!sourceRes.rowCount) {
      sourceRes = await pool.query(
        `INSERT INTO price_sources (source_type, source_label, checked_date, applicability_note, created_by_user_id)
         VALUES ('direct_quotation', 'Provider Portal Self-Reported Quotation', CURRENT_DATE,
                 'Submitted via Provider Portal — pending Admin verification', $1)
         RETURNING id`,
        [req.user!.id]
      );
    }
    const sourceId = sourceRes.rows[0].id as string;

    // Ensure service is linked in facility_services
    await pool.query(
      `INSERT INTO facility_services (facility_id, service_id, is_available)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (facility_id, service_id) DO NOTHING`,
      [facilityId, body.service_id]
    );

    const inserted = await pool.query(
      `INSERT INTO price_observations
        (facility_id, service_id, price_source_id, city_tier, min_inr, expected_inr, max_inr,
         ward_scope, applicability_scope, evidence_level, status, submitted_by, notes)
       VALUES ($1, $2, $3, 'Y', $4, $5, $6, $7, $8, 'medium', 'pending', $9, $10)
       RETURNING *`,
      [
        facilityId,
        body.service_id,
        sourceId,
        body.min_inr,
        body.expected_inr,
        body.max_inr,
        body.ward_scope,
        body.applicability_scope,
        req.user!.id,
        body.notes ?? null,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'provider',
      action: 'provider.price_submitted',
      resourceType: 'price_observation',
      resourceId: inserted.rows[0].id,
      metadata: { facilityId, serviceId: body.service_id, status: 'pending' },
      ipAddress: req.ip,
    });

    res.status(201).json({ observation: inserted.rows[0] });
  }
);

const respondQuotationSchema = z.object({
  status: z.enum(['quoted', 'declined']),
  quoted_min_inr: z.coerce.number().nonnegative().optional().nullable(),
  quoted_max_inr: z.coerce.number().nonnegative().optional().nullable(),
  inclusions_note: z.string().trim().max(500).optional().nullable(),
  exclusions_note: z.string().trim().max(500).optional().nullable(),
  valid_until: z.string().trim().optional().nullable(),
});

providerRouter.get('/quotations', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;

  const result = await pool.query(
    `SELECT
       qr.*,
       s.standard_name AS service_name,
       u.full_name AS patient_name
     FROM quotation_requests qr
     LEFT JOIN services s ON s.id = qr.service_id
     JOIN users u ON u.id = qr.patient_user_id
     WHERE qr.facility_id = $1
     ORDER BY qr.created_at DESC`,
    [facilityId]
  );

  res.json({ quotations: result.rows });
});

providerRouter.patch(
  '/quotations/:id',
  validateBody(respondQuotationSchema),
  async (req: Request, res: Response) => {
    const facilityId = getLinkedFacilityId(req, res);
    if (!facilityId) return;
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof respondQuotationSchema>;

    const existingRes = await pool.query(
      `SELECT id, status, slot_id, patient_user_id FROM consultation_requests
       WHERE id = $1 AND facility_id = $2 LIMIT 1`,
      [id, facilityId]
    );
    if (!existingRes.rowCount) {
      res.status(404).json({ error: 'Consultation request not found' });
      return;
    }

    const currentStatus = String(existingRes.rows[0].status);
    const allowedTransitions: Record<string, string[]> = {
      requested: ['accepted', 'declined', 'completed'],
      pending: ['accepted', 'declined', 'completed'],
      rescheduled: ['accepted', 'declined', 'completed'],
      accepted: ['completed', 'declined'],
      confirmed: ['completed', 'declined'],
    };
    const allowedNext = allowedTransitions[currentStatus] ?? [];
    if (!allowedNext.includes(b.status)) {
      res.status(409).json({
        error: 'INVALID_STATE_TRANSITION',
        message: `Cannot transition consultation from "${currentStatus}" to "${b.status}".`,
      });
      return;
    }

    const updated = await pool.query(
      `UPDATE quotation_requests SET
         status = $1,
         quoted_min_inr = COALESCE($2, quoted_min_inr),
         quoted_max_inr = COALESCE($3, quoted_max_inr),
         inclusions_note = COALESCE($4, inclusions_note),
         exclusions_note = COALESCE($5, exclusions_note),
         valid_until = COALESCE($6::date, valid_until),
         responded_by = $7,
         responded_at = NOW(),
         updated_at = NOW()
       WHERE id = $8 AND facility_id = $9
       RETURNING *`,
      [
        b.status,
        b.quoted_min_inr ?? null,
        b.quoted_max_inr ?? null,
        b.inclusions_note ?? null,
        b.exclusions_note ?? null,
        b.valid_until ?? null,
        req.user!.id,
        id,
        facilityId,
      ]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'Quotation request not found for your facility' });
      return;
    }

    const qr = updated.rows[0];

    await pool.query(
      `INSERT INTO notifications (user_id, title, body, category, link_path)
       VALUES ($1, $2, $3, 'quotation', '/app/costs')`,
      [
        qr.patient_user_id,
        b.status === 'quoted' ? 'Hospital Quotation Received' : 'Quotation Request Declined',
        b.status === 'quoted'
          ? `Quoted ₹${Number(qr.quoted_min_inr ?? 0).toLocaleString('en-IN')} – ₹${Number(qr.quoted_max_inr ?? 0).toLocaleString('en-IN')}.`
          : 'The facility declined your quotation request.',
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'provider',
      action: 'provider.quotation_responded',
      resourceType: 'quotation_request',
      resourceId: id,
      metadata: { status: b.status, facilityId },
      ipAddress: req.ip,
    });

    res.json({ quotation: qr });
  }
);

// ============================================================================
// Provider Consultation Slots, Requests & Shared Document Access
// ============================================================================

providerRouter.get('/slots', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;

  const [slotsRes, doctorsRes] = await Promise.all([
    pool.query(
      `SELECT cs.*, d.full_name AS doctor_name, d.specialty
       FROM consultation_slots cs
       JOIN doctors d ON d.id = cs.doctor_id
       WHERE cs.facility_id = $1
       ORDER BY cs.slot_date DESC, cs.start_time ASC`,
      [facilityId]
    ),
    pool.query(
      `SELECT id, full_name, specialty FROM doctors WHERE facility_id = $1 AND verification_status = 'verified'`,
      [facilityId]
    ),
  ]);

  res.json({ slots: slotsRes.rows, doctors: doctorsRes.rows });
});

providerRouter.post(
  '/slots',
  validateBody(ProviderSlotCreateSchema),
  async (req: Request, res: Response) => {
    const facilityId = getLinkedFacilityId(req, res);
    if (!facilityId) return;
    const b = req.body as z.infer<typeof ProviderSlotCreateSchema>;

    const docCheck = await pool.query(
      `SELECT id FROM doctors WHERE id = $1 AND facility_id = $2 LIMIT 1`,
      [b.doctor_id, facilityId]
    );
    if (!docCheck.rowCount) {
      res.status(403).json({ error: 'Doctor does not belong to your facility' });
      return;
    }

    const startTs = `${b.slot_date}T${b.start_time}:00+05:30`;
    const endTs = `${b.slot_date}T${b.end_time}:00+05:30`;
    const feeVal = b.is_free_offer ? 0 : b.fee_inr ?? null;

    const inserted = await pool.query(
      `INSERT INTO consultation_slots
        (doctor_id, facility_id, slot_start, slot_end, slot_date, start_time, end_time,
         mode, is_free_offer, fee_inr, terms_note, status, created_by)
       VALUES ($1, $2, $3::timestamptz, $4::timestamptz, $5::date, $6, $7, $8, $9, $10, $11, 'open', $12)
       RETURNING *`,
      [
        b.doctor_id,
        facilityId,
        startTs,
        endTs,
        b.slot_date,
        b.start_time,
        b.end_time,
        b.mode,
        b.is_free_offer,
        feeVal,
        b.terms_note ?? null,
        req.user!.id,
      ]
    );

    res.status(201).json({ slot: inserted.rows[0] });
  }
);

providerRouter.patch('/slots/:id', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;
  const id = String(req.params.id);
  const status = req.body.status === 'closed' ? 'closed' : 'open';

  const updated = await pool.query(
    `UPDATE consultation_slots SET status = $1 WHERE id = $2 AND facility_id = $3 RETURNING *`,
    [status, id, facilityId]
  );
  if (!updated.rowCount) {
    res.status(404).json({ error: 'Slot not found' });
    return;
  }
  res.json({ slot: updated.rows[0] });
});

providerRouter.get('/consultations', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;

  const reqRes = await pool.query(
    `SELECT
       cr.*,
       cs.slot_date, cs.start_time, cs.end_time, cs.mode, cs.is_free_offer,
       d.full_name AS doctor_name, d.specialty
     FROM consultation_requests cr
     LEFT JOIN consultation_slots cs ON cs.id = cr.slot_id
     JOIN doctors d ON d.id = cr.doctor_id
     WHERE cr.facility_id = $1
     ORDER BY cr.created_at DESC`,
    [facilityId]
  );

  const reqIds = reqRes.rows.map((r) => r.id as string);
  const sharesRes = reqIds.length
    ? await pool.query(
        `SELECT
           ds.id AS share_id, ds.consultation_request_id, ds.purpose_note, ds.expires_at,
           d.original_filename, d.doc_type
         FROM document_shares ds
         JOIN documents d ON d.id = ds.document_id
         WHERE ds.consultation_request_id = ANY($1::uuid[])
           AND ds.shared_with_facility_id = $2
           AND ds.revoked_at IS NULL
           AND ds.expires_at > NOW()`,
        [reqIds, facilityId]
      )
    : { rows: [] };

  const consultations = reqRes.rows.map((cr) => ({
    ...cr,
    sharedDocuments: sharesRes.rows.filter((s) => s.consultation_request_id === cr.id),
  }));

  res.json({ consultations });
});

const respondConsultSchema = z.object({
  status: z.enum(['accepted', 'declined', 'completed']),
  provider_note: z.string().trim().max(500).optional().nullable(),
});

providerRouter.patch(
  '/consultations/:id',
  validateBody(respondConsultSchema),
  async (req: Request, res: Response) => {
    const facilityId = getLinkedFacilityId(req, res);
    if (!facilityId) return;
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof respondConsultSchema>;

    const existingRes = await pool.query(
      `SELECT id, status, slot_id, patient_user_id FROM consultation_requests
       WHERE id = $1 AND facility_id = $2 LIMIT 1`,
      [id, facilityId]
    );
    if (!existingRes.rowCount) {
      res.status(404).json({ error: 'Consultation request not found' });
      return;
    }

    const currentStatus = String(existingRes.rows[0].status);
    const allowedTransitions: Record<string, string[]> = {
      requested: ['accepted', 'declined', 'completed'],
      pending: ['accepted', 'declined', 'completed'],
      rescheduled: ['accepted', 'declined', 'completed'],
      accepted: ['completed', 'declined'],
      confirmed: ['completed', 'declined'],
    };
    const allowedNext = allowedTransitions[currentStatus] ?? [];
    if (!allowedNext.includes(b.status)) {
      res.status(409).json({
        error: 'INVALID_STATE_TRANSITION',
        message: `Cannot transition consultation from "${currentStatus}" to "${b.status}".`,
      });
      return;
    }

    const updated = await pool.query(
      `UPDATE consultation_requests SET
         status = $1,
         provider_note = COALESCE($2, provider_note),
         completed_at = CASE WHEN $1 = 'completed' THEN NOW() ELSE completed_at END,
         updated_at = NOW()
       WHERE id = $3 AND facility_id = $4
       RETURNING *`,
      [b.status, b.provider_note ?? null, id, facilityId]
    );
    if (!updated.rowCount) {
      res.status(404).json({ error: 'Consultation request not found' });
      return;
    }

    const cr = updated.rows[0];
    if (b.status === 'declined' && cr.slot_id) {
      await pool.query(
        `UPDATE consultation_slots SET status = 'open', is_booked = FALSE WHERE id = $1`,
        [cr.slot_id]
      );
    }

    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
       VALUES ($1, 'consult_updated', $2, $3, 'consult', '/app/consults', '/app/consults')`,
      [
        cr.patient_user_id,
        `Consultation ${b.status}`,
        b.provider_note || `Your consultation status was updated to ${b.status}.`,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: 'provider',
      action: 'provider.consultation_updated',
      resourceType: 'consultation_request',
      resourceId: id,
      metadata: { status: b.status, facilityId },
      ipAddress: req.ip,
    });

    res.json({ consultation: cr });
  }
);

providerRouter.get('/shared-documents/:shareId/file', async (req: Request, res: Response) => {
  const facilityId = getLinkedFacilityId(req, res);
  if (!facilityId) return;
  const shareId = String(req.params.shareId);

  const shareRes = await pool.query(
    `SELECT ds.revoked_at, ds.expires_at, ds.shared_with_facility_id,
            d.storage_key, d.original_filename, d.mime_type
     FROM document_shares ds
     JOIN documents d ON d.id = ds.document_id
     WHERE ds.id = $1 AND ds.shared_with_facility_id = $2
     LIMIT 1`,
    [shareId, facilityId]
  );

  if (!shareRes.rowCount) {
    res.status(404).json({ error: 'Shared document not found' });
    return;
  }

  const row = shareRes.rows[0];
  if (row.revoked_at !== null || new Date(row.expires_at).getTime() <= Date.now()) {
    res.status(403).json({
      error: 'SHARE_REVOKED_OR_EXPIRED',
      message: 'This document share has been revoked by the patient or has expired.',
    });
    return;
  }

  if (!row.storage_key) {
    res.status(404).json({ error: 'No binary file attached to this demo document' });
    return;
  }

  const bytes = await privateStorage.readPrivateFile(row.storage_key);

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: 'provider',
    action: 'provider.shared_document_viewed',
    resourceType: 'document_share',
    resourceId: shareId,
    ipAddress: req.ip,
  });

  res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDisplayFilename(row.original_filename)}"`);
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(bytes);
});
