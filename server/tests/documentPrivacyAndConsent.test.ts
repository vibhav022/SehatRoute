import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockQuery, mockGeminiMultimodal } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockGeminiMultimodal: vi.fn(),
}));

vi.mock('../src/config/db', () => ({
  pool: { query: mockQuery },
  checkDbConnection: vi.fn(async () => true),
}));

vi.mock('../src/services/gemini', () => ({
  generateStructuredJson: vi.fn(async () => ({
    ok: false,
    reason: 'mocked',
    fallbackNeeded: true,
  })),
  generateStructuredMultimodal: mockGeminiMultimodal,
}));

import { app } from '../src/index';
import { checkUserAiConsent } from '../src/services/aiConsent';
import { createDownloadToken, privateStorage } from '../src/services/storage';

function mockSession(userId: string, role: 'patient' | 'provider' | 'admin', facilityId: string | null = null) {
  mockQuery.mockResolvedValueOnce({
    rowCount: 1,
    rows: [
      {
        id: userId,
        full_name: `${role} User`,
        email: `${role}@test.local`,
        role,
        preferred_language: 'en',
        linked_facility_id: facilityId,
      },
    ],
  });
}

describe('Prompt 2 — Medical Document Privacy, Ownership & AI Consent Security', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockGeminiMultimodal.mockReset();
  });

  it('1. blocks AI processing when user has no AI consent (never calls Gemini)', async () => {
    vi.spyOn(privateStorage, 'readPrivateFile').mockResolvedValueOnce(
      Buffer.from('%PDF-1.7\n%mock-pdf'),
    );

    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            mime_type: 'application/pdf',
            storage_key: 'doc-1.pdf',
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const res = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('AI_CONSENT_REQUIRED');
    expect(res.body.code).toBe('consent_required');
    expect(res.body.requiredPurpose).toBe('document_ocr');
    expect(mockGeminiMultimodal).not.toHaveBeenCalled();
  });

  it('2. allows permitted AI feature when explicit purpose consent is active (mocked Gemini)', async () => {
    mockGeminiMultimodal.mockResolvedValueOnce({
      ok: true,
      model: 'gemini-3.5-flash',
      data: {
        lineItems: [
          {
            id: '1',
            description: 'Complete Haemogram / CBC',
            category: 'lab',
            quantity: 1,
            unitAmountInr: 400,
            totalAmountInr: 400,
            confidence: 0.96,
          },
        ],
      },
    });

    vi.spyOn(privateStorage, 'readPrivateFile').mockResolvedValueOnce(
      Buffer.from('%PDF-1.7\n%mock-pdf'),
    );

    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            mime_type: 'application/pdf',
            storage_key: 'doc-1.pdf',
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ granted: true }] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            ocr_status: 'extracted',
            ai_mode: 'gemini',
            storage_key: 'secret-uuid.pdf',
            extracted_json: { lineItems: [{ description: 'Complete Haemogram / CBC' }] },
          },
        ],
      });

    const res = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(200);
    expect(mockGeminiMultimodal).toHaveBeenCalledTimes(1);
    expect(res.body.document.ai_mode).toBe('gemini');
    // storage_key must NEVER be leaked in API responses
    expect(res.body.document.storage_key).toBeUndefined();
  });

  it('3. revoking consent records history, cancels pending jobs, and blocks future AI calls', async () => {
    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // upsert consent_records
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // insert consent_history
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // cancel pending document_ai_jobs
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // audit_logs

    const revokeRes = await request(app)
      .patch('/api/privacy/consents')
      .set('Cookie', ['sr_session=tok'])
      .send({ purpose: 'document_ocr', granted: false });

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.granted).toBe(false);
    expect(
      mockQuery.mock.calls.some((c) => String(c[0]).includes('INSERT INTO consent_history')),
    ).toBe(true);
    expect(
      mockQuery.mock.calls.some((c) =>
        String(c[0]).includes("status = 'cancelled_consent_revoked'"),
      ),
    ).toBe(true);

    // Subsequent analyze call is blocked
    vi.spyOn(privateStorage, 'readPrivateFile').mockResolvedValueOnce(
      Buffer.from('%PDF-1.7\n%mock-pdf'),
    );

    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            mime_type: 'application/pdf',
            storage_key: 'doc-1.pdf',
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ granted: false }] });

    const blockedRes = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok']);

    expect(blockedRes.status).toBe(403);
    expect(mockGeminiMultimodal).not.toHaveBeenCalled();
  });

  it('4. consent for one purpose (document_ocr) does NOT authorize another purpose (document_analysis)', async () => {
    mockQuery.mockImplementation(async (_sql: string, params?: unknown[]) => {
      const purpose = params?.[1];
      if (purpose === 'document_ocr') return { rowCount: 1, rows: [{ granted: true }] };
      return { rowCount: 0, rows: [] };
    });

    const ocrCheck = await checkUserAiConsent('pat-1', 'document_ocr');
    const analysisCheck = await checkUserAiConsent('pat-1', 'document_analysis');

    expect(ocrCheck.granted).toBe(true);
    expect(analysisCheck.granted).toBe(false);
  });

  it('5. prevents a patient from accessing another patient document (IDOR returns 404)', async () => {
    mockSession('pat-2', 'patient');
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const res = await request(app)
      .get('/api/documents/doc-owned-by-pat1')
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(404);
    expect(res.body.document).toBeUndefined();
  });

  it('6. prevents a patient from downloading another patient document even with a token', async () => {
    const otherUserToken = createDownloadToken('doc-owned-by-pat1', 'pat-1', 300);
    mockSession('pat-2', 'patient');

    const res = await request(app)
      .get(`/api/documents/doc-owned-by-pat1/download?token=${otherUserToken}`)
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(403);
  });

  it('7. prevents a provider without an authorized share from accessing a patient document', async () => {
    mockSession('prov-1', 'provider', 'fac-99');
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const directDocRes = await request(app)
      .get('/api/documents/doc-owned-by-pat1')
      .set('Cookie', ['sr_session=tok']);
    expect(directDocRes.status).toBe(404);

    mockSession('prov-1', 'provider', 'fac-99');
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const unsharedRes = await request(app)
      .get('/api/provider/shared-documents/share-other-facility/file')
      .set('Cookie', ['sr_session=tok']);
    expect(unsharedRes.status).toBe(404);
  });

  it('8. prevents an admin from bypassing document ownership restrictions', async () => {
    mockSession('admin-1', 'admin');
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const res = await request(app)
      .get('/api/documents/doc-owned-by-pat1')
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(404);
  });

  it('9. ignores forged frontend consent flags in request body on document analyze', async () => {
    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'lab_report',
            mime_type: 'application/pdf',
            storage_key: null,
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ granted: false }] });

    const res = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok'])
      .send({ aiConsentGranted: true, consent: true, granted: true });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('consent_required');
    expect(mockGeminiMultimodal).not.toHaveBeenCalled();
  });

  it('10. rechecks consent when a pending AI job executes and cancels if revoked', async () => {
    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'job-1',
            document_id: 'doc-1',
            user_id: 'pat-1',
            purpose: 'document_ocr',
            status: 'pending',
            doc_type: 'hospital_estimate',
            mime_type: 'application/pdf',
            storage_key: null,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ granted: false }] }) // revoked before run!
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // UPDATE document_ai_jobs

    const res = await request(app)
      .post('/api/documents/jobs/job-1/run')
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(403);
    expect(res.body.jobStatus).toBe('cancelled_consent_revoked');
    expect(res.body.code).toBe('consent_required');
    expect(mockGeminiMultimodal).not.toHaveBeenCalled();
  });

  it('11. rejects spoofed file types and oversized (>10 MB) uploads', async () => {
    mockSession('pat-1', 'patient');
    const spoofedRes = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', ['sr_session=tok'])
      .field('docType', 'hospital_estimate')
      .attach('file', Buffer.from('not really a jpeg file'), 'fake.jpg');

    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.error).toContain('Unsupported or spoofed');

    mockSession('pat-1', 'patient');
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 128, 0x41);
    const oversizedRes = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', ['sr_session=tok'])
      .field('docType', 'hospital_estimate')
      .attach('file', oversized, 'huge.pdf');

    expect(oversizedRes.status).toBe(413);
    expect(oversizedRes.body.error).toBe('FILE_TOO_LARGE');
  });

  it('12. never leaks sensitive document contents, storage_key, or GEMINI_API_KEY in errors', async () => {
    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'lab_report',
            mime_type: 'application/pdf',
            storage_key: 'private_uploads/secret-key.pdf',
            is_demo_sample: false,
            extracted_json: { secretDiagnosis: 'CONFIDENTIAL_TEXT_SHOULD_NOT_LEAK' },
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const res = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok']);

    const serialized = JSON.stringify(res.body);
    expect(res.status).toBe(403);
    expect(serialized).not.toContain('CONFIDENTIAL_TEXT_SHOULD_NOT_LEAK');
    expect(serialized).not.toContain('secret-key.pdf');
    expect(serialized).not.toContain('AIza');
  });
});
