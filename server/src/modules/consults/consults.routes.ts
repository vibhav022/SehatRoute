import { Request, Response, Router } from 'express';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import {
  TELEMEDICINE_GUIDELINE_REMINDER,
  TelemedicineRequestInputSchema,
  validateTelemedicineGuidelines,
} from './consultRules';

export const consultsRouter = Router();

// GET /api/consultations/slots
consultsRouter.get('/slots', async (req: Request, res: Response) => {
  const specialty = typeof req.query.specialty === 'string' ? req.query.specialty.trim() : '';
  const facilityId = typeof req.query.facilityId === 'string' ? req.query.facilityId.trim() : '';
  const doctorId = typeof req.query.doctorId === 'string' ? req.query.doctorId.trim() : '';
  const mode = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const freeOnly = req.query.freeOnly === 'true';

  const conditions: string[] = [
    `cs.status = 'open'`,
    `d.verification_status = 'verified'`,
    `f.verification_status = 'verified'`,
  ];
  const params: unknown[] = [];

  if (specialty) {
    params.push(`%${specialty}%`);
    conditions.push(`d.specialty ILIKE $${params.length}`);
  }
  if (facilityId) {
    params.push(facilityId);
    conditions.push(`cs.facility_id = $${params.length}`);
  }
  if (doctorId) {
    params.push(doctorId);
    conditions.push(`cs.doctor_id = $${params.length}`);
  }
  if (mode) {
    params.push(mode);
    conditions.push(`cs.mode = $${params.length}`);
  }
  if (city) {
    params.push(city);
    conditions.push(`f.city ILIKE $${params.length}`);
  }
  if (freeOnly) {
    conditions.push(`cs.is_free_offer = TRUE`);
  }

  try {
    const result = await pool.query(
      `SELECT
         cs.id, cs.slot_date, cs.start_time, cs.end_time, cs.mode,
         cs.is_free_offer, cs.fee_inr, cs.terms_note, cs.status,
         d.id AS doctor_id, d.full_name AS doctor_name, d.qualification,
         d.specialty, d.registration_no, d.state_medical_council,
         d.specialty_evidence, d.is_demo_synthetic,
         f.id AS facility_id, f.name AS facility_name, f.city, f.area
       FROM consultation_slots cs
       JOIN doctors d ON d.id = cs.doctor_id
       JOIN facilities f ON f.id = cs.facility_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY cs.slot_date ASC, cs.start_time ASC`,
      params
    );
    res.json({
      slots: result.rows,
      guidelineReminder: TELEMEDICINE_GUIDELINE_REMINDER,
    });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view consultation slots.',
    });
  }
});

// POST /api/consultations/requests
consultsRouter.post(
  '/requests',
  requireAuth,
  validateBody(TelemedicineRequestInputSchema),
  async (req: Request, res: Response) => {
    const body = req.body;
    const guidelineCheck = validateTelemedicineGuidelines(body);
    if (!guidelineCheck.ok) {
      res.status(400).json({ error: guidelineCheck.error });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const slotRes = await client.query(
        `SELECT cs.*, d.facility_id, d.user_id AS doctor_user_id
         FROM consultation_slots cs
         JOIN doctors d ON d.id = cs.doctor_id
         WHERE cs.id = $1 AND cs.status = 'open'
         FOR UPDATE`,
        [body.slotId]
      );

      if (!slotRes.rowCount) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'Selected slot is no longer open' });
        return;
      }

      const slot = slotRes.rows[0];
      if (slot.doctor_user_id && slot.doctor_user_id === req.user!.id) {
        await client.query('ROLLBACK');
        res.status(400).json({
          error: 'SELF_BOOKING_NOT_ALLOWED',
          message: 'Cannot book a consultation slot with your own provider profile.',
        });
        return;
      }
      await client.query(
        `UPDATE consultation_slots SET status = 'booked', is_booked = TRUE WHERE id = $1`,
        [slot.id]
      );

      const reqRes = await client.query(
        `INSERT INTO consultation_requests
          (slot_id, doctor_id, facility_id, patient_user_id,
           patient_name_confirmed, patient_age_confirmed, initiated_by, guardian_name,
           consent_recorded, consent_note, reason_summary, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9, $10, 'requested')
         RETURNING *`,
        [
          slot.id,
          slot.doctor_id,
          slot.facility_id,
          req.user!.id,
          body.patientNameConfirmed,
          body.patientAgeConfirmed,
          body.initiatedBy,
          body.guardianName ?? null,
          guidelineCheck.consentNote,
          guidelineCheck.scrubbedReason,
        ]
      );
      const consultReq = reqRes.rows[0];

      // Optional Vault document shares attached to this consultation
      if (body.attachDocumentIds.length > 0) {
        const expiresAt = new Date(Date.now() + body.shareTtlHours * 60 * 60 * 1000);
        for (const docId of body.attachDocumentIds) {
          const ownDoc = await client.query(
            `SELECT id FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
            [docId, req.user!.id]
          );
          if (ownDoc.rowCount) {
            await client.query(
              `INSERT INTO document_shares
                (document_id, shared_by_user_id, shared_with_facility_id, consultation_request_id, purpose_note, expires_at)
               VALUES ($1, $2, $3, $4, 'Shared for consultation request', $5)`,
              [docId, req.user!.id, slot.facility_id, consultReq.id, expiresAt]
            );
          }
        }
      }

      // Notify linked provider
      const provRes = await client.query(
        `SELECT id FROM users WHERE role = 'provider' AND linked_facility_id = $1 LIMIT 1`,
        [slot.facility_id]
      );
      if (provRes.rowCount) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
           VALUES ($1, 'consult_requested', 'New Consultation Request',
                   $2, 'consult', '/provider/consults', '/provider/consults')`,
          [
            provRes.rows[0].id,
            `${body.patientNameConfirmed} requested a ${slot.mode} slot on ${String(slot.slot_date).slice(0, 10)}.`,
          ]
        );
      }

      await client.query('COMMIT');

      await logAuditEvent({
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        action: 'consultation.requested',
        resourceType: 'consultation_request',
        resourceId: consultReq.id,
        metadata: { slotId: slot.id, attachedDocs: body.attachDocumentIds.length },
        ipAddress: req.ip,
      });

      res.status(201).json({
        request: consultReq,
        guidelineReminder: TELEMEDICINE_GUIDELINE_REMINDER,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
);

// GET /api/consultations/mine
consultsRouter.get('/mine', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
         cr.*,
         cs.slot_date, cs.start_time, cs.end_time, cs.mode, cs.is_free_offer, cs.fee_inr,
         d.full_name AS doctor_name, d.qualification, d.specialty, d.registration_no,
         f.name AS facility_name, f.city
       FROM consultation_requests cr
       LEFT JOIN consultation_slots cs ON cs.id = cr.slot_id
       JOIN doctors d ON d.id = cr.doctor_id
       LEFT JOIN facilities f ON f.id = cr.facility_id
       WHERE cr.patient_user_id = $1
       ORDER BY cr.created_at DESC`,
      [req.user!.id]
    );
    res.json({ requests: result.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// PATCH /api/consultations/:id/cancel
consultsRouter.patch('/:id/cancel', requireAuth, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE consultation_requests SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND patient_user_id = $2 AND status IN ('requested', 'accepted', 'pending', 'confirmed')
       RETURNING *`,
      [id, req.user!.id]
    );
    if (!updated.rowCount) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Cancellable consultation request not found' });
      return;
    }

    const cr = updated.rows[0];
    if (cr.slot_id) {
      await client.query(
        `UPDATE consultation_slots SET status = 'open', is_booked = FALSE WHERE id = $1`,
        [cr.slot_id]
      );
    }

    await client.query('COMMIT');
    res.json({ request: cr });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// PATCH /api/consultations/:id/reschedule
consultsRouter.patch('/:id/reschedule', requireAuth, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const newSlotId = typeof req.body?.slotId === 'string' ? req.body.slotId.trim() : '';
  if (!newSlotId) {
    res.status(400).json({ error: 'New slotId is required to reschedule.' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT * FROM consultation_requests
       WHERE id = $1 AND patient_user_id = $2
         AND status IN ('requested', 'accepted', 'pending', 'confirmed', 'rescheduled')
       FOR UPDATE`,
      [id, req.user!.id]
    );
    if (!existingRes.rowCount) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Reschedulable consultation request not found' });
      return;
    }

    const existing = existingRes.rows[0];
    const newSlotRes = await client.query(
      `SELECT cs.*, d.facility_id, d.user_id AS doctor_user_id
       FROM consultation_slots cs
       JOIN doctors d ON d.id = cs.doctor_id
       WHERE cs.id = $1 AND cs.status = 'open'
       FOR UPDATE`,
      [newSlotId]
    );
    if (!newSlotRes.rowCount) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Selected new slot is no longer open' });
      return;
    }

    const newSlot = newSlotRes.rows[0];
    if (existing.slot_id) {
      await client.query(
        `UPDATE consultation_slots SET status = 'open', is_booked = FALSE WHERE id = $1`,
        [existing.slot_id]
      );
    }
    await client.query(
      `UPDATE consultation_slots SET status = 'booked', is_booked = TRUE WHERE id = $1`,
      [newSlot.id]
    );

    const updated = await client.query(
      `UPDATE consultation_requests SET
         slot_id = $1,
         doctor_id = $2,
         facility_id = $3,
         status = 'rescheduled',
         updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [newSlot.id, newSlot.doctor_id, newSlot.facility_id, id]
    );

    await client.query('COMMIT');
    res.json({ request: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});
