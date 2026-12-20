import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { env } from '../src/config/env';
import { generateStructuredJson } from '../src/services/gemini';
import { preprocessDocumentTextForAi, scrubPii } from '../src/services/piiScrubber';
import {
  createDownloadToken,
  detectMagicMimeType,
  verifyDownloadToken,
} from '../src/services/storage';

const mockQuery = vi.fn();

vi.mock('../src/config/db', () => ({
  pool: {
    query: (...args: unknown[]) => mockQuery(...args),
    connect: vi.fn(),
  },
  checkDbConnection: vi.fn().mockResolvedValue(true),
}));

import { app } from '../src/index';

describe('AI Consent, Document Privacy, PII Protection & Gemini Failure', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it('scrubs personal identifiers while preserving medical measurements', () => {
    const raw =
      'Patient Name: Ramesh Verma\nPhone: 9876543210\nAadhaar: 1234 5678 9012\nHemoglobin: 10.4 g/dL (Ref: 12.0 - 15.5)\nFasting Glucose: 138 mg/dL';
    const res = preprocessDocumentTextForAi(raw);
    expect(res.scrubbedText).not.toContain('Ramesh Verma');
    expect(res.scrubbedText).not.toContain('9876543210');
    expect(res.scrubbedText).not.toContain('1234 5678 9012');
    expect(res.scrubbedText).toContain('10.4 g/dL');
    expect(res.scrubbedText).toContain('138 mg/dL');
    expect(res.redactedCount).toBeGreaterThanOrEqual(2);
  });

  it('rejects spoofed file signatures and tampered download tokens', () => {
    expect(detectMagicMimeType(Buffer.from('plain text masquerading as jpg'))).toBeNull();
    expect(detectMagicMimeType(Buffer.from('%PDF-1.7\n1 0 obj'))).toBe('application/pdf');

    const tok = createDownloadToken('doc-1', 'user-1', 300);
    expect(verifyDownloadToken(tok, 'doc-1', 'user-1')).toBe(true);
    expect(verifyDownloadToken(tok + 'x', 'doc-1', 'user-1')).toBe(false);
    expect(verifyDownloadToken(tok, 'doc-1', 'other-user')).toBe(false);
  });

  it('returns fallbackNeeded cleanly when GEMINI_API_KEY is missing', async () => {
    const prevKey = env.GEMINI_API_KEY;
    env.GEMINI_API_KEY = '';
    try {
      const res = await generateStructuredJson({
        systemInstruction: 'test',
        userPrompt: 'test',
        responseJsonSchema: { type: 'object', properties: { ok: { type: 'boolean' } } },
        zodSchema: z.object({ ok: z.boolean() }),
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.fallbackNeeded).toBe(true);
      }
    } finally {
      env.GEMINI_API_KEY = prevKey;
    }
  });

  it('enforces ai_processing consent on POST /api/documents/:id/analyze (denied & granted)', async () => {
    // 1. Consent denied -> 403 AI_CONSENT_REQUIRED
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-1',
            full_name: 'Patient',
            email: 'p@test.com',
            role: 'patient',
            preferred_language: 'en',
            linked_facility_id: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'u-1',
            doc_type: 'lab_report',
            mime_type: 'application/pdf',
            storage_key: null,
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ granted: false }],
      });

    const denied = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok1']);
    expect(denied.status).toBe(403);
    expect(denied.body.error).toBe('AI_CONSENT_REQUIRED');

    // 2. Consent granted, Gemini key missing -> manual_required with empty arrays (no fake patient values!)
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-1',
            full_name: 'Patient',
            email: 'p@test.com',
            role: 'patient',
            preferred_language: 'en',
            linked_facility_id: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'u-1',
            doc_type: 'lab_report',
            mime_type: 'application/pdf',
            storage_key: null,
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ granted: true }],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            ai_mode: 'manual_required',
            redacted_before_ai: false,
            extracted_json: { lineItems: [], prescriptionItems: [], labMetrics: [] },
          },
        ],
      });

    const granted = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok1']);
    expect(granted.status).toBe(200);
    expect(granted.body.document.ai_mode).toBe('manual_required');
    expect(granted.body.document.extracted_json.labMetrics).toEqual([]);
  });

  it('scrubs PII in scrubPii utility', () => {
    const out = scrubPii('Email me at test@example.com or call +91 9876543210');
    expect(out.scrubbedText).toContain('[REDACTED_EMAIL]');
    expect(out.scrubbedText).toContain('[REDACTED_PHONE]');
  });
});
