import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth, SESSION_COOKIE_NAME } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import { privateStorage } from '../../services/storage';

export const privacyRouter = Router();

privacyRouter.use(requireAuth);

const CONSENT_PURPOSES: Array<{
  purpose:
    | 'location'
    | 'ai_processing'
    | 'document_ocr'
    | 'document_analysis'
    | 'bill_xray'
    | 'health_profile'
    | 'doctor_sharing';
  title: string;
  description: string;
  externalProvider: string | null;
}> = [
  {
    purpose: 'location',
    title: 'Location Access',
    description: 'Use GPS or manual city/PIN to calculate distances to verified facilities.',
    externalProvider: null,
  },
  {
    purpose: 'ai_processing',
    title: 'Copilot AI Navigation (Google Gemini)',
    description:
      'Sends PII-scrubbed symptom/navigation text to Google Gemini to structure care needs. Revoking stops future calls but cannot delete data already transmitted.',
    externalProvider: 'Google Gemini API',
  },
  {
    purpose: 'document_ocr',
    title: 'Medical Bill & Estimate OCR (Google Gemini)',
    description:
      'Sends uploaded hospital bills/estimates to Google Gemini to extract line items. Optional — manual entry works without AI.',
    externalProvider: 'Google Gemini API',
  },
  {
    purpose: 'document_analysis',
    title: 'Prescription & Lab Report AI Extraction (Google Gemini)',
    description:
      'Sends uploaded prescriptions or lab reports to Google Gemini to structure test values/items. Never diagnoses or prescribes.',
    externalProvider: 'Google Gemini API',
  },
  {
    purpose: 'bill_xray',
    title: 'BillXray AI-Assisted Explanations',
    description:
      'Optional consent for future AI-assisted billing explanations. Deterministic CGHS/NPPA checks run locally without external AI.',
    externalProvider: 'Google Gemini API',
  },
  {
    purpose: 'health_profile',
    title: 'Health Profile Storage',
    description: 'Store optional personal allergies, chronic conditions, blood group, and emergency contact in Vault.',
    externalProvider: null,
  },
  {
    purpose: 'doctor_sharing',
    title: 'Doctor Document Sharing',
    description: 'Allow time-limited sharing of specific Vault documents with selected consultation providers.',
    externalProvider: null,
  },
];

const PatchConsentSchema = z.object({
  purpose: z.enum([
    'location',
    'ai_processing',
    'document_ocr',
    'document_analysis',
    'bill_xray',
    'health_profile',
    'doctor_sharing',
  ]),
  granted: z.boolean(),
});

const DeleteAccountSchema = z.object({
  confirmText: z.literal('DELETE', {
    errorMap: () => ({ message: 'Type DELETE to confirm account deletion' }),
  }),
});

// GET /api/privacy/consents
privacyRouter.get('/consents', async (req: Request, res: Response) => {
  try {
    const dbRes = await pool.query(
      `SELECT purpose, consent_type, granted, notice_version, updated_at, granted_at
       FROM consent_records
       WHERE user_id = $1`,
      [req.user!.id]
    );

    const byPurpose = new Map<string, Record<string, unknown>>();
    for (const row of dbRes.rows) {
      const key = (row.purpose || row.consent_type) as string;
      byPurpose.set(key, row);
    }

    const consents = CONSENT_PURPOSES.map((def) => {
      const existing = byPurpose.get(def.purpose);
      return {
        ...def,
        granted: existing ? Boolean(existing.granted) : false,
        noticeVersion: (existing?.notice_version as string) ?? 'v1.0-2026',
        updatedAt: existing?.updated_at ?? existing?.granted_at ?? null,
      };
    });

    res.json({
      consents,
      dpdpNotice:
        'Privacy-engineering baseline informed by the DPDP Rules, 2025 (G.S.R. 846(E)) — not a legal compliance certification. Security audit logs retain anonymized event metadata for investigation hygiene.',
    });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// PATCH /api/privacy/consents
privacyRouter.patch(
  '/consents',
  validateBody(PatchConsentSchema),
  async (req: Request, res: Response) => {
    const { purpose, granted } = req.body as z.infer<typeof PatchConsentSchema>;
    const def = CONSENT_PURPOSES.find((p) => p.purpose === purpose)!;

    await pool.query(
      `INSERT INTO consent_records
        (user_id, consent_type, purpose, policy_version, notice_version, granted, purpose_summary, revoked_at, updated_at)
       VALUES ($1, $2, $2, 'v1.0-2026', 'v1.0-2026', $3, $4,
               CASE WHEN $3 = FALSE THEN NOW() ELSE NULL END, NOW())
       ON CONFLICT (user_id, purpose) WHERE purpose IS NOT NULL DO UPDATE SET
         granted = EXCLUDED.granted,
         revoked_at = CASE WHEN EXCLUDED.granted = FALSE THEN NOW() ELSE NULL END,
         updated_at = NOW()`,
      [req.user!.id, purpose, granted, def.description]
    );

    // Record immutable consent history event
    await pool.query(
      `INSERT INTO consent_history
        (user_id, purpose, action, notice_version, purpose_summary, external_provider)
       VALUES ($1, $2, $3, 'v1.0-2026', $4, $5)`,
      [
        req.user!.id,
        purpose,
        granted ? 'granted' : 'revoked',
        def.description,
        def.externalProvider,
      ]
    );

    // If AI document consent is withdrawn, cancel any pending queued AI jobs for that purpose
    if (!granted && (purpose === 'document_ocr' || purpose === 'document_analysis' || purpose === 'bill_xray')) {
      await pool.query(
        `UPDATE document_ai_jobs
         SET status = 'cancelled_consent_revoked', error_code = 'CONSENT_REVOKED', updated_at = NOW()
         WHERE user_id = $1 AND purpose = $2 AND status = 'pending'`,
        [req.user!.id, purpose]
      );
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: granted ? 'privacy.consent_granted' : 'privacy.consent_revoked',
      resourceType: 'consent_record',
      resourceId: purpose,
      ipAddress: req.ip,
    });

    res.json({ ok: true, purpose, granted });
  }
);

// GET /api/privacy/consents/history
privacyRouter.get('/consents/history', async (req: Request, res: Response) => {
  try {
    const histRes = await pool.query(
      `SELECT id, purpose, action, notice_version, purpose_summary, external_provider, created_at
       FROM consent_history
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user!.id]
    );
    res.json({ history: histRes.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// GET /api/privacy/export (JSON export; strips password_hash & storage_key)
privacyRouter.get('/export', async (req: Request, res: Response) => {
  const userId = req.user!.id;

  const [userRes, profileRes, consentsRes, plansRes, copilotRes, consultsRes, docsRes, sharesRes] =
    await Promise.all([
      pool.query(
        `SELECT id, email, full_name, role, preferred_language, created_at FROM users WHERE id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT age, blood_group, allergies_text, chronic_conditions_text,
                emergency_contact_name, emergency_contact_phone, updated_at
         FROM patient_profiles WHERE user_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT purpose, granted, notice_version, updated_at FROM consent_records WHERE user_id = $1`,
        [userId]
      ),
      pool.query(`SELECT id, title, target_budget_inr, status, created_at FROM care_plans WHERE user_id = $1`, [userId]),
      pool.query(
        `SELECT id, language, intent, condition_type, redacted_prompt_summary, confirmed_json, status, created_at
         FROM copilot_sessions WHERE user_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT id, doctor_id, facility_id, patient_name_confirmed, patient_age_confirmed, status, created_at
         FROM consultation_requests WHERE patient_user_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT id, doc_type, original_filename, mime_type, file_size_bytes, ocr_status, created_at
         FROM documents WHERE user_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT id, document_id, shared_with_facility_id, purpose_note, expires_at, revoked_at, created_at
         FROM document_shares WHERE shared_by_user_id = $1`,
        [userId]
      ),
    ]);

  await logAuditEvent({
    actorUserId: userId,
    actorRole: req.user!.role,
    action: 'privacy.data_exported',
    resourceType: 'user',
    resourceId: userId,
    ipAddress: req.ip,
  });

  res.json({
    exportedAt: new Date().toISOString(),
    account: userRes.rows[0] ?? null,
    healthProfile: profileRes.rows[0] ?? null,
    consents: consentsRes.rows,
    carePlans: plansRes.rows,
    copilotSessions: copilotRes.rows,
    consultations: consultsRes.rows,
    documentsMetadata: docsRes.rows,
    documentShares: sharesRes.rows,
  });
});

// DELETE /api/privacy/account
privacyRouter.delete(
  '/account',
  validateBody(DeleteAccountSchema),
  async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const role = req.user!.role;

    // Collect physical storage_keys before deleting user row
    const docsRes = await pool.query(
      `SELECT storage_key FROM documents WHERE user_id = $1 AND storage_key IS NOT NULL`,
      [userId]
    );
    const storageKeys = docsRes.rows.map((r) => r.storage_key as string);

    await pool.query(`DELETE FROM users WHERE id = $1`, [userId]);

    for (const key of storageKeys) {
      await privateStorage.deletePrivateFile(key);
    }

    await logAuditEvent({
      actorUserId: null,
      actorRole: role,
      action: 'privacy.account_deleted',
      resourceType: 'user',
      resourceId: null,
      metadata: { filesUnlinked: storageKeys.length },
      ipAddress: req.ip,
    });

    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true, filesUnlinked: storageKeys.length });
  }
);
