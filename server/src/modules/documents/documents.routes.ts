import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import {
  checkUserAiConsent,
  getRequiredAiPurposeForDocType,
} from '../../services/aiConsent';
import { logAuditEvent } from '../../services/audit';
import {
  createDownloadToken,
  detectMagicMimeType,
  privateStorage,
  sanitizeDisplayFilename,
  verifyDownloadToken,
} from '../../services/storage';
import { runBillAudit } from './billAuditEngine';
import {
  ConfirmDocumentSchema,
  DemoPresetSchema,
  DocTypeSchema,
} from './documents.schema';
import {
  executePendingDocumentAiJob,
  extractDocumentWithAiOrFallback,
  getDemoPresetPayload,
  loadBenchmarkCatalog,
} from './documents.service';

export const documentsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function handleUploadSingle(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: 'FILE_TOO_LARGE',
        message: 'Uploaded file exceeds the 10 MB size limit.',
      });
      return;
    }
    res.status(400).json({
      error: 'UPLOAD_ERROR',
      message: 'Invalid file upload request.',
    });
  });
}

function sanitizeDocumentRow(row: Record<string, unknown>): Record<string, unknown> {
  const { storage_key: _omitted, ...safe } = row;
  return safe;
}

// GET /api/documents/download (HMAC token + owner check; placed before /:id)
// Also support /api/documents/:id/download below
documentsRouter.get('/:id/download', requireAuth, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const token = typeof req.query.token === 'string' ? req.query.token : '';

  if (!verifyDownloadToken(token, id, req.user!.id)) {
    res.status(403).json({ error: 'Invalid or expired download token' });
    return;
  }

  const docRes = await pool.query(
    `SELECT storage_key, original_filename, mime_type FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, req.user!.id]
  );
  if (!docRes.rowCount || !docRes.rows[0].storage_key) {
    res.status(404).json({ error: 'Document file not found' });
    return;
  }

  const row = docRes.rows[0];
  const bytes = await privateStorage.readPrivateFile(row.storage_key);

  res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDisplayFilename(row.original_filename)}"`);
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(bytes);
});

documentsRouter.use(requireAuth);

// GET /api/documents
documentsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, doc_type, original_filename, mime_type, file_size_bytes,
              is_demo_sample, language, ocr_status, ai_mode, created_at, updated_at
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user!.id]
    );
    res.json({ documents: result.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// POST /api/documents/upload
documentsRouter.post('/upload', handleUploadSingle, async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const docTypeParsed = DocTypeSchema.safeParse(req.body.docType);
  if (!docTypeParsed.success) {
    res.status(400).json({ error: 'Invalid docType' });
    return;
  }

  const language = req.body.language === 'hi' ? 'hi' : 'en';
  const detectedMime = detectMagicMimeType(req.file.buffer);
  if (!detectedMime) {
    res.status(400).json({
      error: 'Unsupported or spoofed file signature. Allowed: JPG, PNG, WebP, PDF.',
    });
    return;
  }

  const { storageKey } = await privateStorage.savePrivateFile(req.file.buffer, detectedMime);
  const safeName = sanitizeDisplayFilename(req.file.originalname);

  const inserted = await pool.query(
    `INSERT INTO documents
      (user_id, storage_key, original_filename, mime_type, file_size_bytes,
       doc_type, ocr_status, language, is_demo_sample)
     VALUES ($1, $2, $3, $4, $5, $6, 'uploaded', $7, FALSE)
     RETURNING id, doc_type, original_filename, mime_type, file_size_bytes, ocr_status, language, created_at`,
    [req.user!.id, storageKey, safeName, detectedMime, req.file.size, docTypeParsed.data, language]
  );

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'document_uploaded',
    resourceType: 'document',
    resourceId: inserted.rows[0].id,
    metadata: { docType: docTypeParsed.data, mime: detectedMime },
    ipAddress: req.ip,
  });

  res.status(201).json({ document: inserted.rows[0] });
});

// POST /api/documents/demo-sample
documentsRouter.post(
  '/demo-sample',
  validateBody(DemoPresetSchema),
  async (req: Request, res: Response) => {
    const { preset, language } = req.body;
    const payload = getDemoPresetPayload(preset);

    const inserted = await pool.query(
      `INSERT INTO documents
        (user_id, storage_key, original_filename, mime_type, file_size_bytes,
         doc_type, ocr_status, ai_mode, is_demo_sample, language, extracted_json, redacted_before_ai, redaction_note)
       VALUES ($1, NULL, $2, 'application/json', 0, $3, 'extracted', 'demo_preset', TRUE, $4, $5::jsonb, TRUE, 'Synthetic demo preset — no real patient PII.')
       RETURNING *`,
      [
        req.user!.id,
        payload.filename,
        payload.docType,
        language,
        JSON.stringify(payload.extractedJson),
      ]
    );

    res.status(201).json({ document: sanitizeDocumentRow(inserted.rows[0]) });
  }
);

// POST /api/documents/:id/jobs (enqueue tracked AI job; requires active purpose consent)
documentsRouter.post('/:id/jobs', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const docRes = await pool.query(
    `SELECT id, doc_type FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, req.user!.id]
  );
  if (!docRes.rowCount) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const requiredPurpose = getRequiredAiPurposeForDocType(docRes.rows[0].doc_type as string);
  const consent = await checkUserAiConsent(req.user!.id, requiredPurpose);
  if (!consent.granted) {
    res.status(403).json({
      error: 'AI_CONSENT_REQUIRED',
      code: 'consent_required',
      requiredPurpose,
      message: consent.reason,
      manualEntryAllowed: true,
    });
    return;
  }

  const jobRes = await pool.query(
    `INSERT INTO document_ai_jobs (document_id, user_id, purpose, status)
     VALUES ($1, $2, $3, 'pending')
     RETURNING id, document_id, purpose, status, created_at`,
    [id, req.user!.id, requiredPurpose]
  );
  res.status(201).json({ job: jobRes.rows[0] });
});

// POST /api/documents/jobs/:jobId/run (rechecks active consent at execution time)
documentsRouter.post('/jobs/:jobId/run', async (req: Request, res: Response) => {
  const jobId = String(req.params.jobId);
  const result = await executePendingDocumentAiJob(jobId, req.user!.id);
  if (!result.ok) {
    res.status(result.statusCode).json({
      error: result.error,
      code: result.code,
      ...(result.jobStatus ? { jobStatus: result.jobStatus } : {}),
      message: result.message,
    });
    return;
  }
  res.json({
    jobStatus: result.jobStatus,
    document: sanitizeDocumentRow(result.document),
  });
});

// POST /api/documents/:id/analyze
documentsRouter.post('/:id/analyze', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const docRes = await pool.query(
    `SELECT * FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, req.user!.id]
  );
  if (!docRes.rowCount) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  const doc = docRes.rows[0];
  if (doc.is_demo_sample && doc.extracted_json) {
    res.json({ document: sanitizeDocumentRow(doc) });
    return;
  }

  // Enforce explicit purpose-specific AI consent BEFORE reading/sending document to Gemini
  // (never trusts any consent flag supplied in request body)
  const requiredPurpose = getRequiredAiPurposeForDocType(doc.doc_type as string);
  const consent = await checkUserAiConsent(req.user!.id, requiredPurpose);
  if (!consent.granted) {
    res.status(403).json({
      error: 'AI_CONSENT_REQUIRED',
      code: 'consent_required',
      requiredPurpose,
      message: consent.reason,
      manualEntryAllowed: true,
    });
    return;
  }

  let buffer: Buffer | null = null;
  if (doc.storage_key) {
    buffer = await privateStorage.readPrivateFile(doc.storage_key);
  }

  const extraction = await extractDocumentWithAiOrFallback(doc.doc_type, buffer, doc.mime_type);

  const updated = await pool.query(
    `UPDATE documents SET
       ocr_status = $1,
       ai_mode = $2,
       extracted_json = $3::jsonb,
       redacted_before_ai = $4,
       redaction_note = $5,
       updated_at = NOW()
     WHERE id = $6 AND user_id = $7
     RETURNING *`,
    [
      extraction.ocrStatus,
      extraction.aiMode,
      JSON.stringify(extraction.extractedJson),
      extraction.redactedBeforeAi,
      extraction.redactionNote,
      id,
      req.user!.id,
    ]
  );

  res.json({
    document: sanitizeDocumentRow(updated.rows[0]),
    extractionStatus: extraction.ocrStatus,
    failureCode: extraction.failureCode ?? null,
    aiError: extraction.aiError ?? null,
  });
});

// POST /api/documents/:id/manual-entry (safe manual workflow when AI consent is declined)
documentsRouter.post('/:id/manual-entry', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const updated = await pool.query(
    `UPDATE documents SET
       ocr_status = 'requires_manual_entry',
       ai_mode = 'manual_required',
       extracted_json = '{"lineItems":[],"prescriptionItems":[],"labMetrics":[]}'::jsonb,
       redacted_before_ai = FALSE,
       redaction_note = 'Manual entry mode selected (no external AI processing).',
       updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [id, req.user!.id]
  );
  if (!updated.rowCount) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  res.json({ document: sanitizeDocumentRow(updated.rows[0]) });
});

// PATCH /api/documents/:id/confirm
documentsRouter.patch(
  '/:id/confirm',
  validateBody(ConfirmDocumentSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { confirmedItems, applicabilityContext } = req.body;

    const docRes = await pool.query(
      `SELECT * FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [id, req.user!.id]
    );
    if (!docRes.rowCount) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    const doc = docRes.rows[0];
    const { catalog, dbAvailable } = await loadBenchmarkCatalog();
    let analysisJson: Record<string, unknown> = {};

    if (doc.doc_type === 'hospital_estimate' || doc.doc_type === 'hospital_bill' || doc.doc_type === 'bill') {
      const ctx = applicabilityContext ?? {
        billingContext: 'private_cash',
        cityTier: 'Y',
        accreditation: 'nabh_nabl',
        ward: 'semi_private',
      };
      for (const it of confirmedItems as Array<Record<string, unknown>>) {
        const desc = typeof it.description === 'string' ? it.description.trim() : '';
        const hasUnit = typeof it.unitAmountInr === 'number' && Number.isFinite(it.unitAmountInr) && it.unitAmountInr >= 0;
        const hasTotal = typeof it.totalAmountInr === 'number' && Number.isFinite(it.totalAmountInr) && it.totalAmountInr >= 0;
        const hasQty = typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity >= 0;
        if (!desc || !hasUnit || !hasTotal || !hasQty) {
          res.status(400).json({
            error: 'MISSING_CONFIRMED_FIELDS',
            message: 'Every confirmed bill line must include description, quantity, unit amount, and total amount (0 is allowed if genuinely ₹0).',
          });
          return;
        }
      }
      const items = confirmedItems.map((it: Record<string, unknown>, idx: number) => ({
        id: String(it.id ?? `item-${idx}`),
        description: String(it.description).trim(),
        category: typeof it.category === 'string' && it.category.trim() ? it.category.trim() : 'other',
        quantity: Number(it.quantity),
        unitAmountInr: Number(it.unitAmountInr),
        totalAmountInr: Number(it.totalAmountInr),
      }));
      const auditReport = runBillAudit(items, ctx, catalog);
      analysisJson = { kind: 'bill_xray', dbAvailable, ...auditReport };
    } else if (doc.doc_type === 'prescription') {
      const matchedServices: Array<{ id: string; standard_name: string; category: string }> = [];
      const unmatchedItems: string[] = [];

      for (const item of confirmedItems) {
        const name = String(item.name ?? '').toLowerCase();
        const match = catalog.find(
          (s) =>
            s.standard_name.toLowerCase().includes(name) ||
            name.includes(s.standard_name.toLowerCase()) ||
            (Array.isArray(s.synonyms_json) &&
              (s.synonyms_json as string[]).some((syn) => name.includes(String(syn).toLowerCase())))
        );
        if (match && !matchedServices.some((m) => m.id === match.id)) {
          matchedServices.push({
            id: match.id,
            standard_name: match.standard_name,
            category: 'service',
          });
        } else if (!match) {
          unmatchedItems.push(String(item.name ?? ''));
        }
      }

      analysisJson = {
        kind: 'prescription_scan',
        dbAvailable,
        matchedServices,
        unmatchedItems,
        disclaimer: 'Prescription extraction does not diagnose or recommend changing prescribed doses.',
      };
    } else {
      // lab_report
      analysisJson = {
        kind: 'lab_summary',
        ...(doc.extracted_json ?? {}),
        labMetrics: confirmedItems,
        disclaimer: 'Lab summary explains values against lab reference ranges only — does not diagnose.',
      };
    }

    const updated = await pool.query(
      `UPDATE documents SET
         ocr_status = 'confirmed',
         confirmed_json = $1::jsonb,
         applicability_context_json = $2::jsonb,
         analysis_json = $3::jsonb,
         updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [
        JSON.stringify(confirmedItems),
        applicabilityContext ? JSON.stringify(applicabilityContext) : null,
        JSON.stringify(analysisJson),
        id,
        req.user!.id,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: 'document_confirmed',
      resourceType: 'document',
      resourceId: id,
      metadata: { docType: doc.doc_type, itemsCount: confirmedItems.length },
      ipAddress: req.ip,
    });

    res.json({ document: sanitizeDocumentRow(updated.rows[0]) });
  }
);

// GET /api/documents/:id/report
documentsRouter.get('/:id/report', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const docRes = await pool.query(
    `SELECT * FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, req.user!.id]
  );
  if (!docRes.rowCount) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  const doc = docRes.rows[0];
  res.json({
    reportVersion: '1.0',
    generatedAt: new Date().toISOString(),
    disclaimer:
      'SehatRoute BillXray & Document Summary is an informational navigation and billing-transparency report — NOT a medical diagnosis or legal determination.',
    document: {
      id: doc.id,
      docType: doc.doc_type,
      originalFilename: doc.original_filename,
      isDemoSample: doc.is_demo_sample,
      ocrStatus: doc.ocr_status,
      aiMode: doc.ai_mode,
    },
    analysis: doc.analysis_json,
  });
});

// GET /api/documents/:id
documentsRouter.get('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const docRes = await pool.query(
    `SELECT * FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, req.user!.id]
  );
  if (!docRes.rowCount) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  const doc = docRes.rows[0];
  const downloadUrl = doc.storage_key
    ? `/api/documents/${doc.id}/download?token=${createDownloadToken(doc.id, req.user!.id)}`
    : null;

  res.json({ document: sanitizeDocumentRow(doc), downloadUrl });
});

// DELETE /api/documents/:id
documentsRouter.delete('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const docRes = await pool.query(
    `DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING storage_key`,
    [id, req.user!.id]
  );
  if (!docRes.rowCount) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  try {
    await pool.query(
      `DELETE FROM family_shared_items WHERE item_type = 'document' AND item_id = $1 AND owner_user_id = $2`,
      [id, req.user!.id]
    );
  } catch {
    // Ignore if family_shared_items table/rows are absent
  }

  await privateStorage.deletePrivateFile(docRes.rows[0].storage_key);
  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'document_deleted',
    resourceType: 'document',
    resourceId: id,
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});
