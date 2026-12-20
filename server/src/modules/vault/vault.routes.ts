import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import { createDownloadToken } from '../../services/storage';

export const vaultRouter = Router();

vaultRouter.use(requireAuth);

const UpdateProfileSchema = z.object({
  age: z.coerce.number().int().min(0).max(120).optional().nullable(),
  blood_group: z.string().trim().max(10).optional().nullable(),
  allergies_text: z.string().trim().max(500).optional().nullable(),
  chronic_conditions_text: z.string().trim().max(500).optional().nullable(),
  emergency_contact_name: z.string().trim().max(120).optional().nullable(),
  emergency_contact_phone: z.string().trim().max(30).optional().nullable(),
});

const CreateShareSchema = z.object({
  documentId: z.string().uuid(),
  sharedWithFacilityId: z.string().uuid(),
  consultationRequestId: z.string().uuid().optional().nullable(),
  ttlHours: z.coerce.number().refine((v) => [24, 72, 168].includes(v), {
    message: 'ttlHours must be 24, 72, or 168',
  }),
  purposeNote: z.string().trim().min(2).max(240).default('Shared for clinical consultation'),
});

// GET /api/vault/profile
vaultRouter.get('/profile', async (req: Request, res: Response) => {
  try {
    const consentRes = await pool.query(
      `SELECT granted FROM consent_records WHERE user_id = $1 AND purpose = 'health_profile' LIMIT 1`,
      [req.user!.id]
    );
    const consentGranted = consentRes.rows[0]?.granted === true;

    const profRes = await pool.query(
      `SELECT age, blood_group, allergies_text, chronic_conditions_text,
              emergency_contact_name, emergency_contact_phone, updated_at
       FROM patient_profiles WHERE user_id = $1 LIMIT 1`,
      [req.user!.id]
    );

    res.json({
      consentGranted,
      profile: profRes.rows[0] ?? null,
    });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// PUT /api/vault/profile
vaultRouter.put(
  '/profile',
  validateBody(UpdateProfileSchema),
  async (req: Request, res: Response) => {
    const consentRes = await pool.query(
      `SELECT granted FROM consent_records WHERE user_id = $1 AND purpose = 'health_profile' LIMIT 1`,
      [req.user!.id]
    );
    if (consentRes.rows[0]?.granted !== true) {
      res.status(403).json({
        error: 'CONSENT_REQUIRED',
        message: 'Enable "Health Profile Storage" consent in Privacy & Consent before saving health history.',
      });
      return;
    }

    const b = req.body as z.infer<typeof UpdateProfileSchema>;
    const upserted = await pool.query(
      `INSERT INTO patient_profiles
        (user_id, age, blood_group, allergies_text, chronic_conditions_text,
         emergency_contact_name, emergency_contact_phone, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         age = COALESCE($2, patient_profiles.age),
         blood_group = COALESCE($3, patient_profiles.blood_group),
         allergies_text = COALESCE($4, patient_profiles.allergies_text),
         chronic_conditions_text = COALESCE($5, patient_profiles.chronic_conditions_text),
         emergency_contact_name = COALESCE($6, patient_profiles.emergency_contact_name),
         emergency_contact_phone = COALESCE($7, patient_profiles.emergency_contact_phone),
         updated_at = NOW()
       RETURNING age, blood_group, allergies_text, chronic_conditions_text,
                 emergency_contact_name, emergency_contact_phone, updated_at`,
      [
        req.user!.id,
        b.age ?? null,
        b.blood_group ?? null,
        b.allergies_text ?? null,
        b.chronic_conditions_text ?? null,
        b.emergency_contact_name ?? null,
        b.emergency_contact_phone ?? null,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: 'vault.profile_updated',
      resourceType: 'patient_profile',
      resourceId: req.user!.id,
      ipAddress: req.ip,
    });

    res.json({ profile: upserted.rows[0] });
  }
);

// GET /api/vault/documents (NO storage_key exposed!)
vaultRouter.get('/documents', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
         d.id, d.doc_type, d.original_filename, d.mime_type, d.file_size_bytes,
         d.is_demo_sample, d.ocr_status, d.created_at,
         (d.storage_key IS NOT NULL) AS has_file,
         COUNT(ds.id) FILTER (WHERE ds.revoked_at IS NULL AND ds.expires_at > NOW())::int AS active_shares_count
       FROM documents d
       LEFT JOIN document_shares ds ON ds.document_id = d.id
       WHERE d.user_id = $1
       GROUP BY d.id
       ORDER BY d.created_at DESC`,
      [req.user!.id]
    );

    const documents = result.rows.map((row) => ({
      ...row,
      downloadUrl: row.has_file
        ? `/api/documents/${row.id}/download?token=${createDownloadToken(row.id, req.user!.id)}`
        : null,
    }));

    res.json({ documents });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// GET /api/vault/shares
vaultRouter.get('/shares', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
         ds.id, ds.document_id, ds.shared_with_facility_id, ds.consultation_request_id,
         ds.purpose_note, ds.expires_at, ds.revoked_at, ds.created_at,
         d.original_filename, d.doc_type,
         f.name AS facility_name
       FROM document_shares ds
       JOIN documents d ON d.id = ds.document_id
       LEFT JOIN facilities f ON f.id = ds.shared_with_facility_id
       WHERE ds.shared_by_user_id = $1
       ORDER BY ds.created_at DESC`,
      [req.user!.id]
    );

    const shares = result.rows.map((s) => {
      const isRevoked = Boolean(s.revoked_at);
      const isExpired = new Date(s.expires_at).getTime() <= Date.now();
      return {
        ...s,
        shareStatus: isRevoked ? 'revoked' : isExpired ? 'expired' : 'active',
      };
    });

    res.json({ shares });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// POST /api/vault/shares
vaultRouter.post(
  '/shares',
  validateBody(CreateShareSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof CreateShareSchema>;

    const consentRes = await pool.query(
      `SELECT granted FROM consent_records WHERE user_id = $1 AND purpose = 'doctor_sharing' LIMIT 1`,
      [req.user!.id]
    );
    if (consentRes.rows[0]?.granted !== true) {
      res.status(403).json({
        error: 'CONSENT_REQUIRED',
        message: 'Enable "Doctor Document Sharing" consent in Privacy & Consent before sharing documents.',
      });
      return;
    }

    const ownDoc = await pool.query(
      `SELECT id FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [b.documentId, req.user!.id]
    );
    if (!ownDoc.rowCount) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    const expiresAt = new Date(Date.now() + b.ttlHours * 60 * 60 * 1000);
    const inserted = await pool.query(
      `INSERT INTO document_shares
        (document_id, shared_by_user_id, shared_with_facility_id, consultation_request_id, purpose_note, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        b.documentId,
        req.user!.id,
        b.sharedWithFacilityId,
        b.consultationRequestId ?? null,
        b.purposeNote,
        expiresAt,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: 'vault.document_shared',
      resourceType: 'document_share',
      resourceId: inserted.rows[0].id,
      metadata: { documentId: b.documentId, facilityId: b.sharedWithFacilityId, ttlHours: b.ttlHours },
      ipAddress: req.ip,
    });

    res.status(201).json({ share: inserted.rows[0] });
  }
);

// DELETE /api/vault/shares/:shareId (immediate revocation)
vaultRouter.delete('/shares/:shareId', async (req: Request, res: Response) => {
  const shareId = String(req.params.shareId);
  const updated = await pool.query(
    `UPDATE document_shares SET revoked_at = NOW()
     WHERE id = $1 AND shared_by_user_id = $2 AND revoked_at IS NULL
     RETURNING id`,
    [shareId, req.user!.id]
  );

  if (!updated.rowCount) {
    res.status(404).json({ error: 'Active share not found' });
    return;
  }

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'vault.share_revoked',
    resourceType: 'document_share',
    resourceId: shareId,
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});
