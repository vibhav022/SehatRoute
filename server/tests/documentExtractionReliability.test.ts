import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGenerateContent, mockQuery } = vi.hoisted(() => ({
  mockGenerateContent: vi.fn(),
  mockQuery: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: mockGenerateContent,
    };
  },
}));

vi.mock('../src/config/db', () => ({
  pool: {
    query: (...args: unknown[]) => mockQuery(...args),
    connect: vi.fn(),
  },
  checkDbConnection: vi.fn(async () => true),
}));

import { env } from '../src/config/env';
import { app } from '../src/index';
import { extractDocumentWithAiOrFallback } from '../src/modules/documents/documents.service';
import { privateStorage } from '../src/services/storage';

const SAMPLE_PDF = Buffer.from('%PDF-1.7\n%sample');
let savedApiKey = env.GEMINI_API_KEY;

function mockSession(userId: string) {
  mockQuery.mockResolvedValueOnce({
    rowCount: 1,
    rows: [
      {
        id: userId,
        full_name: 'Patient User',
        email: 'patient@test.local',
        role: 'patient',
        preferred_language: 'en',
        linked_facility_id: null,
      },
    ],
  });
}

describe('Prompt 3 — AI/OCR Fallback Elimination & Extraction Reliability', () => {
  beforeEach(() => {
    savedApiKey = env.GEMINI_API_KEY;
    env.GEMINI_API_KEY = 'test-mock-key-never-called-live';
    mockGenerateContent.mockReset();
    mockQuery.mockReset();
  });

  afterEach(() => {
    env.GEMINI_API_KEY = savedApiKey;
  });

  it('1. missing GEMINI_API_KEY never returns fabricated medical data', async () => {
    env.GEMINI_API_KEY = '';
    const res = await extractDocumentWithAiOrFallback('hospital_estimate', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('extraction_failed');
    expect(res.aiMode).toBe('manual_required');
    expect(res.failureCode).toBe('missing_api_key');
    expect(res.extractedJson.lineItems).toEqual([]);
    expect(mockGenerateContent).not.toHaveBeenCalled();
  });

  it('2. Gemini quota failure (RESOURCE_EXHAUSTED) never returns fabricated extraction results', async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED: quota exceeded'));
    const res = await extractDocumentWithAiOrFallback('prescription', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('extraction_failed');
    expect(res.failureCode).toBe('quota_exceeded');
    expect(res.extractedJson.prescriptionItems).toEqual([]);
  });

  it('3. network timeout (AbortError) never returns fabricated extraction results', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    mockGenerateContent.mockRejectedValueOnce(abortErr);

    const res = await extractDocumentWithAiOrFallback('lab_report', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('extraction_failed');
    expect(res.failureCode).toBe('timeout');
    expect(res.extractedJson.labMetrics).toEqual([]);
  });

  it('4. malformed JSON is rejected cleanly without fallback data', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: '{broken-json::' });
    const res = await extractDocumentWithAiOrFallback('hospital_bill', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('extraction_failed');
    expect(res.failureCode).toBe('malformed_json');
    expect(res.extractedJson.lineItems).toEqual([]);
  });

  it('5. invalid response types and unexpected extra fields are rejected by strict Zod schema', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        lineItems: [{ id: '1', description: 'CBC', quantity: 'two', unitAmountInr: 300, totalAmountInr: 300 }],
        unexpectedSecretField: 'should-reject',
      }),
    });
    const res = await extractDocumentWithAiOrFallback('hospital_bill', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('extraction_failed');
    expect(res.failureCode).toBe('schema_validation_failed');
    expect(res.extractedJson.lineItems).toEqual([]);
  });

  it('6 & 7. missing medicine name and missing dosage remain null (never guessed)', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        patientName: null,
        doctorName: 'Dr. Test',
        prescriptionDate: null,
        prescriptionItems: [
          {
            id: 'rx-1',
            itemType: 'medicine',
            name: null,
            strength: null,
            dosage: null,
            frequency: null,
            duration: null,
            route: null,
            instructions: null,
            notes: null,
            confidence: null,
          },
        ],
      }),
    });

    const res = await extractDocumentWithAiOrFallback('prescription', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('unreadable');
    const item = (res.extractedJson.prescriptionItems as Array<Record<string, unknown>>)[0];
    expect(item.name).toBeNull();
    expect(item.dosage).toBeNull();
    expect(item.confidence).toBeNull();
    expect(item.missingFields).toEqual(['name', 'dosage']);
  });

  it('8 & 9. missing lab results remain null and missing refRange forces flag to unknown', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        patientName: null,
        labName: 'City Lab',
        reportDate: null,
        labMetrics: [
          {
            id: 'l-1',
            testName: 'Hemoglobin',
            observedValue: '10.2',
            unit: 'g/dL',
            refRange: null,
            flag: 'low', // model tried to label low without refRange!
            confidence: null,
          },
          {
            id: 'l-2',
            testName: 'Platelets',
            observedValue: null,
            unit: null,
            refRange: null,
            flag: 'normal',
            confidence: null,
          },
        ],
        summaryEn: null,
        summaryHi: null,
        questionsForDoctorEn: [],
        questionsForDoctorHi: [],
      }),
    });

    const res = await extractDocumentWithAiOrFallback('lab_report', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('partially_extracted');
    const metrics = res.extractedJson.labMetrics as Array<Record<string, unknown>>;
    expect(metrics[0].refRange).toBeNull();
    expect(metrics[0].flag).toBe('unknown');
    expect(metrics[1].observedValue).toBeNull();
    expect(metrics[1].flag).toBe('unknown');
  });

  it('10 & 11. missing invoice totals stay null (not 0) while genuine zero (0) is preserved', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        facilityName: 'Test Clinic',
        invoiceNumber: null,
        invoiceDate: null,
        taxInr: null,
        lineItems: [
          {
            id: 'b-1',
            description: 'Follow-up Consultation (Free)',
            category: 'consultation',
            quantity: 1,
            unitAmountInr: 0,
            totalAmountInr: 0,
            confidence: 0.91,
          },
          {
            id: 'b-2',
            description: 'CBC Test',
            category: 'lab',
            quantity: 1,
            unitAmountInr: null,
            totalAmountInr: null,
            confidence: null,
          },
        ],
      }),
    });

    const res = await extractDocumentWithAiOrFallback('hospital_bill', SAMPLE_PDF, 'application/pdf');
    expect(res.ocrStatus).toBe('partially_extracted');
    const items = res.extractedJson.lineItems as Array<Record<string, unknown>>;
    expect(items[0].unitAmountInr).toBe(0);
    expect(items[0].totalAmountInr).toBe(0);
    expect(items[1].unitAmountInr).toBeNull();
    expect(items[1].totalAmountInr).toBeNull();

    // Confirming a line with null totalAmountInr must fail validation rather than turning null -> 0
    mockSession('pat-1');
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'doc-1', user_id: 'pat-1', doc_type: 'hospital_bill' }],
    });

    const confirmNullRes = await request(app)
      .patch('/api/documents/doc-1/confirm')
      .set('Cookie', ['sr_session=tok'])
      .send({
        confirmedItems: [
          { id: 'b-2', description: 'CBC Test', quantity: 1, unitAmountInr: null, totalAmountInr: null },
        ],
      });
    expect(confirmNullRes.status).toBe(400);
    expect(confirmNullRes.body.error).toBe('MISSING_CONFIRMED_FIELDS');
  });

  it('12, 14 & 15. partial extraction preserves valid items, marks unverified, and manual entry is distinct', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        patientName: null,
        doctorName: 'Dr. Sharma',
        prescriptionDate: '2026-12-20',
        prescriptionItems: [
          {
            id: 'rx-1',
            itemType: 'medicine',
            name: 'Paracetamol',
            strength: '500 mg',
            dosage: null,
            frequency: null,
            duration: null,
            route: null,
            instructions: null,
            notes: null,
            confidence: null,
          },
        ],
      }),
    });

    const partial = await extractDocumentWithAiOrFallback('prescription', SAMPLE_PDF, 'application/pdf');
    expect(partial.ocrStatus).toBe('partially_extracted');
    const rx = (partial.extractedJson.prescriptionItems as Array<Record<string, unknown>>)[0];
    expect(rx.name).toBe('Paracetamol');
    expect(rx.entrySource).toBe('ai_ocr');
    expect(rx.verified).toBe(false);
    expect(rx.requiresHumanVerification).toBe(true);

    // Manual entry sets distinct status & mode
    mockSession('pat-1');
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'doc-1',
          ocr_status: 'requires_manual_entry',
          ai_mode: 'manual_required',
        },
      ],
    });
    const manualRes = await request(app)
      .post('/api/documents/doc-1/manual-entry')
      .set('Cookie', ['sr_session=tok']);
    expect(manualRes.status).toBe(200);
    expect(manualRes.body.document.ocr_status).toBe('requires_manual_entry');
    expect(manualRes.body.document.ai_mode).toBe('manual_required');
  });

  it('13 & 16. failed extraction preserves uploaded document and never injects synthetic demo data', async () => {
    env.GEMINI_API_KEY = '';
    vi.spyOn(privateStorage, 'readPrivateFile').mockResolvedValueOnce(SAMPLE_PDF);
    mockSession('pat-1');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-real',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            mime_type: 'application/pdf',
            storage_key: 'real-uuid.pdf',
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ granted: true }] })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-real',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            ocr_status: 'extraction_failed',
            ai_mode: 'manual_required',
            is_demo_sample: false,
            extracted_json: { lineItems: [], prescriptionItems: [], labMetrics: [] },
          },
        ],
      });

    const res = await request(app)
      .post('/api/documents/doc-real/analyze')
      .set('Cookie', ['sr_session=tok']);

    expect(res.status).toBe(200);
    expect(res.body.extractionStatus).toBe('extraction_failed');
    expect(res.body.failureCode).toBe('missing_api_key');
    expect(JSON.stringify(res.body)).not.toContain('Laparoscopic Cholecystectomy Package');
    expect(JSON.stringify(res.body)).not.toContain('10.4');
  });

  it('17 & 18. OCR retry cannot bypass AI consent or document ownership', async () => {
    // Retry without consent -> 403
    mockSession('pat-1');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'doc-1',
            user_id: 'pat-1',
            doc_type: 'hospital_estimate',
            mime_type: 'application/pdf',
            storage_key: 'real-uuid.pdf',
            is_demo_sample: false,
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ granted: false }] });

    const noConsentRetry = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok']);
    expect(noConsentRetry.status).toBe(403);
    expect(noConsentRetry.body.code).toBe('consent_required');

    // Retry on another user's document -> 404
    mockSession('pat-2');
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const idorRetry = await request(app)
      .post('/api/documents/doc-1/analyze')
      .set('Cookie', ['sr_session=tok']);
    expect(idorRetry.status).toBe(404);
  });
});
