import { pool } from '../../config/db';
import { type AiConsentPurpose, checkUserAiConsent } from '../../services/aiConsent';
import { type GeminiErrorCode, generateStructuredMultimodal } from '../../services/gemini';
import { scrubPii } from '../../services/piiScrubber';
import { privateStorage } from '../../services/storage';
import type { ServiceBenchmarkCatalogRow } from './billAuditEngine';
import {
  BILL_EXTRACT_JSON_SCHEMA,
  GeminiBillExtractSchema,
  GeminiLabExtractSchema,
  GeminiRxExtractSchema,
  LAB_EXTRACT_JSON_SCHEMA,
  RX_EXTRACT_JSON_SCHEMA,
} from './documents.schema';

export function getDemoPresetPayload(preset: string) {
  if (preset === 'inflated_chole_estimate') {
    return {
      docType: 'hospital_estimate' as const,
      filename: 'DEMO_Gallbladder_Surgery_Estimate.pdf',
      extractedJson: {
        lineItems: [
          {
            id: 'demo-1',
            description: 'Laparoscopic Cholecystectomy Package',
            category: 'surgery',
            quantity: 1,
            unitAmountInr: 68000,
            totalAmountInr: 68000,
            confidence: 0.98,
          },
          {
            id: 'demo-2',
            description: 'Consumables Kit (OT Lump Sum)',
            category: 'consumable',
            quantity: 1,
            unitAmountInr: 9500,
            totalAmountInr: 9500,
            confidence: 0.95,
          },
          {
            id: 'demo-3',
            description: 'ECG Electrodes / Leads',
            category: 'consumable',
            quantity: 1,
            unitAmountInr: 1200,
            totalAmountInr: 1200,
            confidence: 0.94,
          },
          {
            id: 'demo-4',
            description: 'USG Whole Abdomen',
            category: 'imaging',
            quantity: 1,
            unitAmountInr: 1800,
            totalAmountInr: 1800,
            confidence: 0.97,
          },
          {
            id: 'demo-5',
            description: 'Misc Admin Fee',
            category: 'other',
            quantity: 1,
            unitAmountInr: 2500,
            totalAmountInr: 2500,
            confidence: 0.91,
          },
        ],
      },
    };
  }

  if (preset === 'coronary_stent_bill') {
    return {
      docType: 'hospital_bill' as const,
      filename: 'DEMO_Angioplasty_Stent_Bill.pdf',
      extractedJson: {
        lineItems: [
          {
            id: 'demo-s1',
            description: 'Balloon Coronary Angioplasty',
            category: 'procedure',
            quantity: 1,
            unitAmountInr: 135000,
            totalAmountInr: 135000,
            confidence: 0.97,
          },
          {
            id: 'demo-s2',
            description: 'Drug Eluting Stent (DES)',
            category: 'implant',
            quantity: 1,
            unitAmountInr: 55000,
            totalAmountInr: 55000,
            confidence: 0.99,
          },
          {
            id: 'demo-s3',
            description: 'Discharge Summary & Report Copy Fee',
            category: 'other',
            quantity: 1,
            unitAmountInr: 850,
            totalAmountInr: 850,
            confidence: 0.95,
          },
        ],
      },
    };
  }

  // rx_and_lab_sample
  return {
    docType: 'lab_report' as const,
    filename: 'DEMO_CBC_Lab_Report.pdf',
    extractedJson: {
      labMetrics: [
        {
          id: 'lab-1',
          testName: 'Hemoglobin (Hb)',
          observedValue: '10.4',
          unit: 'g/dL',
          refRange: '12.0 - 15.5',
          flag: 'low',
        },
        {
          id: 'lab-2',
          testName: 'Total Leukocyte Count (WBC)',
          observedValue: '7,400',
          unit: '/cumm',
          refRange: '4,000 - 11,000',
          flag: 'normal',
        },
        {
          id: 'lab-3',
          testName: 'Fasting Blood Glucose',
          observedValue: '138',
          unit: 'mg/dL',
          refRange: '70 - 99',
          flag: 'high',
        },
      ],
      summaryEn:
        'Your sample report shows Hemoglobin slightly below the listed lab reference range and Fasting Blood Glucose above the reference range, while WBC count is within range. Please review these values with your doctor.',
      summaryHi:
        'आपकी सैंपल रिपोर्ट में हीमोग्लोबिन प्रयोगशाला की सामान्य सीमा से थोड़ा कम और फास्टिंग ब्लड शुगर सामान्य सीमा से अधिक है, जबकि WBC सामान्य है। कृपया इन परिणामों पर अपने डॉक्टर से चर्चा करें।',
      questionsForDoctorEn: [
        'Could my hemoglobin level (10.4 g/dL) explain fatigue, and what follow-up test or diet steps do you recommend?',
        'Given fasting glucose of 138 mg/dL, should I get an HbA1c test to evaluate average blood sugar?',
      ],
      questionsForDoctorHi: [
        'क्या 10.4 g/dL हीमोग्लोबिन के लिए कोई अतिरिक्त जांच या आहार सलाह आवश्यक है?',
        '138 mg/dL फास्टिंग शुगर को देखते हुए क्या मुझे HbA1c जांच करवानी चाहिए?',
      ],
    },
  };
}

export type DocumentExtractionStatus =
  | 'extracted'
  | 'partially_extracted'
  | 'unreadable'
  | 'extraction_failed'
  | 'requires_manual_entry';

export interface ExtractionResultPayload {
  ocrStatus: DocumentExtractionStatus;
  aiMode: 'gemini' | 'manual_required';
  extractedJson: Record<string, unknown>;
  redactedBeforeAi: boolean;
  redactionNote: string;
  failureCode?: GeminiErrorCode | 'unsupported_doc_type' | 'empty_file';
  aiError?: string;
}

function scrubNullable(val: string | null | undefined): string | null {
  if (!val) return null;
  const cleaned = scrubPii(val).scrubbedText.trim();
  return cleaned.length > 0 ? cleaned : null;
}

export async function extractDocumentWithAiOrFallback(
  docType: string,
  buffer: Buffer | null,
  mimeType: string
): Promise<ExtractionResultPayload> {
  if (!buffer || buffer.length === 0) {
    return {
      ocrStatus: 'extraction_failed',
      aiMode: 'manual_required',
      failureCode: 'empty_file',
      aiError: 'No readable file bytes were available — please enter items manually or re-upload.',
      extractedJson: {
        lineItems: [],
        prescriptionItems: [],
        labMetrics: [],
        extractionMeta: {
          status: 'extraction_failed',
          failureCode: 'empty_file',
          safeMessage: 'No readable file bytes were available — please enter items manually.',
        },
      },
      redactedBeforeAi: false,
      redactionNote: 'AI extraction not run (empty or missing file buffer).',
    };
  }

  const base64 = buffer.toString('base64');
  let failureCode: GeminiErrorCode | 'unsupported_doc_type' | undefined;
  let aiError: string | undefined;

  if (docType === 'hospital_estimate' || docType === 'hospital_bill' || docType === 'bill') {
    const res = await generateStructuredMultimodal({
      inlineData: { data: base64, mimeType },
      systemInstruction:
        'Extract hospital bill/estimate line items accurately. If a field is missing or unreadable, return null for that field. NEVER guess or invent amounts, dates, or item descriptions. Omit patient phone numbers, emails, and Aadhaar IDs.',
      prompt:
        'Extract facilityName, invoiceNumber, invoiceDate (YYYY-MM-DD or null), taxInr, and lineItems (id, description, category, quantity, unitAmountInr, totalAmountInr, confidence or null).',
      jsonSchema: BILL_EXTRACT_JSON_SCHEMA,
      zodSchema: GeminiBillExtractSchema,
    });
    if (res.ok) {
      const sanitizedItems = res.data.lineItems.map((it) => {
        const desc = scrubNullable(it.description);
        const missingFields: string[] = [];
        if (!desc) missingFields.push('description');
        if (it.quantity === null) missingFields.push('quantity');
        if (it.unitAmountInr === null) missingFields.push('unitAmountInr');
        if (it.totalAmountInr === null) missingFields.push('totalAmountInr');

        return {
          id: it.id,
          description: desc,
          category: scrubNullable(it.category),
          quantity: it.quantity,
          unitAmountInr: it.unitAmountInr,
          totalAmountInr: it.totalAmountInr,
          confidence: it.confidence ?? null,
          entrySource: 'ai_ocr' as const,
          verified: false,
          requiresHumanVerification: true,
          missingFields,
          fieldStatus: missingFields.length > 0 ? 'partially_extracted' : 'extracted',
        };
      });

      const hasAnyReadable = sanitizedItems.some((it) => it.description !== null);
      const hasAnyMissing = sanitizedItems.some((it) => it.missingFields.length > 0);
      const ocrStatus: DocumentExtractionStatus =
        sanitizedItems.length === 0 || !hasAnyReadable
          ? 'unreadable'
          : hasAnyMissing
          ? 'partially_extracted'
          : 'extracted';

      return {
        ocrStatus,
        aiMode: 'gemini',
        extractedJson: {
          facilityName: scrubNullable(res.data.facilityName),
          invoiceNumber: scrubNullable(res.data.invoiceNumber),
          invoiceDate: res.data.invoiceDate,
          taxInr: res.data.taxInr,
          lineItems: sanitizedItems,
          extractionMeta: {
            status: ocrStatus,
            requiresHumanVerification: true,
            unreadableOrMissingCount: sanitizedItems.filter((i) => i.missingFields.length > 0).length,
          },
        },
        redactedBeforeAi: false,
        redactionNote:
          'Multimodal image/PDF sent to Gemini under explicit document_ocr consent; extracted text fields scrubbed post-OCR.',
      };
    }
    failureCode = res.errorCode;
    aiError = res.reason;
  } else if (docType === 'prescription') {
    const res = await generateStructuredMultimodal({
      inlineData: { data: base64, mimeType },
      systemInstruction:
        'Extract tests, procedures, medicines, reported diagnosis/condition written on the prescription, and patient-friendly care & dietary precautions (parhez). If any field (name, strength, dosage, frequency, duration, date, diagnosis) is missing or unreadable, return null. NEVER guess medicine names or dosages, NEVER diagnose beyond what is written on the prescription, and omit patient phone/email/Aadhaar.',
      prompt:
        'Extract patientName, doctorName, prescriptionDate (YYYY-MM-DD or null), reportedDiagnosis (condition/diagnosis written by the doctor or null), prescriptionItems (id, itemType, name, strength, dosage, frequency, duration, route, instructions, notes, confidence or null), summaryEn, summaryHi (plain-language summary in Hindi/Hinglish), precautionsEn, precautionsHi (what to take care of / dhyaan rakhne wali baatein), dietaryParhezEn, dietaryParhezHi (what foods/habits to avoid or follow / parhez), questionsForDoctorEn, and questionsForDoctorHi.',
      jsonSchema: RX_EXTRACT_JSON_SCHEMA,
      zodSchema: GeminiRxExtractSchema,
    });
    if (res.ok) {
      const sanitizedRx = res.data.prescriptionItems.map((it) => {
        const name = scrubNullable(it.name);
        const dosage = scrubNullable(it.dosage);
        const missingFields: string[] = [];
        if (!name) missingFields.push('name');
        if (it.itemType === 'medicine' && !dosage) missingFields.push('dosage');

        return {
          id: it.id,
          itemType: it.itemType,
          name,
          strength: scrubNullable(it.strength),
          dosage,
          frequency: scrubNullable(it.frequency),
          duration: scrubNullable(it.duration),
          route: scrubNullable(it.route),
          instructions: scrubNullable(it.instructions),
          notes: scrubNullable(it.notes),
          confidence: it.confidence ?? null,
          entrySource: 'ai_ocr' as const,
          verified: false,
          requiresHumanVerification: true,
          missingFields,
          fieldStatus: missingFields.length > 0 ? 'partially_extracted' : 'extracted',
        };
      });

      const hasAnyReadable = sanitizedRx.some((it) => it.name !== null);
      const hasAnyMissing = sanitizedRx.some((it) => it.missingFields.length > 0);
      const ocrStatus: DocumentExtractionStatus =
        sanitizedRx.length === 0 || !hasAnyReadable
          ? 'unreadable'
          : hasAnyMissing
          ? 'partially_extracted'
          : 'extracted';

      return {
        ocrStatus,
        aiMode: 'gemini',
        extractedJson: {
          patientName: scrubNullable(res.data.patientName),
          doctorName: scrubNullable(res.data.doctorName),
          prescriptionDate: res.data.prescriptionDate,
          reportedDiagnosis: scrubNullable(res.data.reportedDiagnosis),
          prescriptionItems: sanitizedRx,
          summaryEn: scrubNullable(res.data.summaryEn),
          summaryHi: scrubNullable(res.data.summaryHi),
          precautionsEn: res.data.precautionsEn,
          precautionsHi: res.data.precautionsHi,
          dietaryParhezEn: res.data.dietaryParhezEn,
          dietaryParhezHi: res.data.dietaryParhezHi,
          questionsForDoctorEn: res.data.questionsForDoctorEn,
          questionsForDoctorHi: res.data.questionsForDoctorHi,
          extractionMeta: {
            status: ocrStatus,
            requiresHumanVerification: true,
            unreadableOrMissingCount: sanitizedRx.filter((i) => i.missingFields.length > 0).length,
          },
        },
        redactedBeforeAi: false,
        redactionNote:
          'Multimodal prescription image/PDF sent to Gemini under explicit document_analysis consent; extracted text scrubbed post-OCR.',
      };
    }
    failureCode = res.errorCode;
    aiError = res.reason;
  } else if (docType === 'lab_report') {
    const res = await generateStructuredMultimodal({
      inlineData: { data: base64, mimeType },
      systemInstruction:
        'Extract lab test metrics, values, units, reference ranges, any impression/condition noted on the report, and practical general care & dietary precautions (parhez) tied strictly to the observed lab metrics. If any value, unit, reference range, or date is missing or unreadable, return null and set flag to "unknown". NEVER invent lab values or reference ranges, and NEVER diagnose.',
      prompt:
        'Extract patientName, labName, reportDate (YYYY-MM-DD or null), reportedDiagnosis (report impression/condition if written or null), labMetrics, summaryEn, summaryHi (plain-language Hindi/Hinglish summary), precautionsEn, precautionsHi (kya dhyaan me rakhna chahiye), dietaryParhezEn, dietaryParhezHi (kya parhez karna hai), questionsForDoctorEn, and questionsForDoctorHi.',
      jsonSchema: LAB_EXTRACT_JSON_SCHEMA,
      zodSchema: GeminiLabExtractSchema,
    });
    if (res.ok) {
      const sanitizedMetrics = res.data.labMetrics.map((m) => {
        const testName = scrubNullable(m.testName);
        const observedValue = scrubNullable(m.observedValue);
        const refRange = scrubNullable(m.refRange);
        const missingFields: string[] = [];
        if (!testName) missingFields.push('testName');
        if (!observedValue) missingFields.push('observedValue');
        if (!refRange) missingFields.push('refRange');

        return {
          id: m.id,
          testName,
          observedValue,
          unit: scrubNullable(m.unit),
          refRange,
          flag: observedValue && refRange ? m.flag : ('unknown' as const),
          confidence: m.confidence ?? null,
          entrySource: 'ai_ocr' as const,
          verified: false,
          requiresHumanVerification: true,
          missingFields,
          fieldStatus: missingFields.length > 0 ? 'partially_extracted' : 'extracted',
        };
      });

      const hasAnyReadable = sanitizedMetrics.some((m) => m.testName !== null && m.observedValue !== null);
      const hasAnyMissing = sanitizedMetrics.some((m) => m.missingFields.length > 0);
      const ocrStatus: DocumentExtractionStatus =
        sanitizedMetrics.length === 0 || !hasAnyReadable
          ? 'unreadable'
          : hasAnyMissing
          ? 'partially_extracted'
          : 'extracted';

      return {
        ocrStatus,
        aiMode: 'gemini',
        extractedJson: {
          patientName: scrubNullable(res.data.patientName),
          labName: scrubNullable(res.data.labName),
          reportDate: res.data.reportDate,
          reportedDiagnosis: scrubNullable(res.data.reportedDiagnosis),
          labMetrics: sanitizedMetrics,
          summaryEn: scrubNullable(res.data.summaryEn),
          summaryHi: scrubNullable(res.data.summaryHi),
          precautionsEn: res.data.precautionsEn,
          precautionsHi: res.data.precautionsHi,
          dietaryParhezEn: res.data.dietaryParhezEn,
          dietaryParhezHi: res.data.dietaryParhezHi,
          questionsForDoctorEn: res.data.questionsForDoctorEn,
          questionsForDoctorHi: res.data.questionsForDoctorHi,
          extractionMeta: {
            status: ocrStatus,
            requiresHumanVerification: true,
            unreadableOrMissingCount: sanitizedMetrics.filter((i) => i.missingFields.length > 0).length,
          },
        },
        redactedBeforeAi: false,
        redactionNote:
          'Multimodal lab report sent to Gemini under explicit document_analysis consent; summaries scrubbed post-OCR.',
      };
    }
    failureCode = res.errorCode;
    aiError = res.reason;
  } else {
    failureCode = 'unsupported_doc_type';
    aiError = 'Document type requires manual entry or explicit classification.';
  }

  const isUnreadable = failureCode === 'empty_response' || failureCode === 'safety_refusal';
  const failedStatus: DocumentExtractionStatus =
    failureCode === 'unsupported_doc_type'
      ? 'requires_manual_entry'
      : isUnreadable
      ? 'unreadable'
      : 'extraction_failed';

  // Never fabricate fake extracted patient values on AI failure; require clean manual entry.
  return {
    ocrStatus: failedStatus,
    aiMode: 'manual_required',
    failureCode,
    aiError,
    extractedJson: {
      lineItems: [],
      prescriptionItems: [],
      labMetrics: [],
      extractionMeta: {
        status: failedStatus,
        failureCode: failureCode ?? 'provider_error',
        safeMessage: aiError ?? 'AI extraction unavailable — please enter items manually.',
      },
    },
    redactedBeforeAi: false,
    redactionNote:
      'AI extraction failed or unavailable — no fabricated medical data was generated. Original uploaded file preserved for manual entry.',
  };
}

export async function loadBenchmarkCatalog(): Promise<{
  catalog: ServiceBenchmarkCatalogRow[];
  dbAvailable: boolean;
}> {
  try {
    const res = await pool.query(`
      SELECT DISTINCT ON (s.id)
        s.id, s.cghs_code, s.standard_name, s.standard_name_hi, s.synonyms_json,
        s.ward_adjusts, s.super_specialty_applies,
        po.expected_inr AS cghs_base_inr,
        ps.source_type,
        ps.source_label,
        TO_CHAR(ps.effective_date, 'YYYY-MM-DD') AS effective_date
      FROM services s
      LEFT JOIN price_observations po
        ON po.service_id = s.id AND po.facility_id IS NULL AND po.status = 'approved'
      LEFT JOIN price_sources ps ON ps.id = po.price_source_id
      ORDER BY s.id, ps.effective_date DESC NULLS LAST, po.updated_at DESC NULLS LAST
    `);
    return {
      catalog: res.rows.map((r) => ({
        id: r.id,
        cghs_code: r.cghs_code ?? null,
        source_type: r.source_type ?? null,
        source_label: r.source_label ?? null,
        effective_date: r.effective_date ?? null,
        standard_name: r.standard_name,
        standard_name_hi: r.standard_name_hi,
        synonyms_json: r.synonyms_json,
        ward_adjusts: Boolean(r.ward_adjusts),
        super_specialty_applies: Boolean(r.super_specialty_applies),
        cghs_base_inr: r.cghs_base_inr ? Number(r.cghs_base_inr) : null,
      })),
      dbAvailable: true,
    };
  } catch {
    return { catalog: [], dbAvailable: false };
  }
}

export async function executePendingDocumentAiJob(
  jobId: string,
  userId: string
): Promise<
  | { ok: true; jobStatus: 'completed'; document: Record<string, unknown> }
  | { ok: false; statusCode: 403 | 404; error: string; code: string; jobStatus?: string; message: string }
> {
  const jobRes = await pool.query(
    `SELECT j.id, j.document_id, j.user_id, j.purpose, j.status,
            d.doc_type, d.mime_type, d.storage_key
     FROM document_ai_jobs j
     JOIN documents d ON d.id = j.document_id AND d.user_id = j.user_id
     WHERE j.id = $1 AND j.user_id = $2
     LIMIT 1`,
    [jobId, userId]
  );

  if (!jobRes.rowCount) {
    return {
      ok: false,
      statusCode: 404,
      error: 'AI job not found',
      code: 'job_not_found',
      message: 'Document AI job not found.',
    };
  }

  const job = jobRes.rows[0];
  if (job.status === 'cancelled_consent_revoked') {
    return {
      ok: false,
      statusCode: 403,
      error: 'AI_CONSENT_REQUIRED',
      code: 'consent_required',
      jobStatus: 'cancelled_consent_revoked',
      message: 'This pending AI job was cancelled because AI consent was revoked.',
    };
  }

  // Recheck active consent at job execution time BEFORE reading file or calling Gemini
  const consent = await checkUserAiConsent(userId, job.purpose as AiConsentPurpose);
  if (!consent.granted) {
    await pool.query(
      `UPDATE document_ai_jobs
       SET status = 'cancelled_consent_revoked', error_code = 'consent_required', updated_at = NOW()
       WHERE id = $1 AND user_id = $2`,
      [jobId, userId]
    );
    return {
      ok: false,
      statusCode: 403,
      error: 'AI_CONSENT_REQUIRED',
      code: 'consent_required',
      jobStatus: 'cancelled_consent_revoked',
      message: consent.reason ?? 'AI consent has been revoked; pending job cancelled.',
    };
  }

  let buffer: Buffer | null = null;
  if (job.storage_key) {
    buffer = await privateStorage.readPrivateFile(job.storage_key);
  }

  const extraction = await extractDocumentWithAiOrFallback(job.doc_type, buffer, job.mime_type);
  const updatedDoc = await pool.query(
    `UPDATE documents SET
       ocr_status = $1,
       ai_mode = $2,
       extracted_json = $3::jsonb,
       redacted_before_ai = $4,
       redaction_note = $5,
       updated_at = NOW()
     WHERE id = $6 AND user_id = $7
     RETURNING id, user_id, doc_type, original_filename, mime_type, file_size_bytes,
               is_demo_sample, language, ocr_status, ai_mode, redacted_before_ai,
               redaction_note, extracted_json, confirmed_json, analysis_json,
               applicability_context_json, created_at, updated_at`,
    [
      extraction.ocrStatus,
      extraction.aiMode,
      JSON.stringify(extraction.extractedJson),
      extraction.redactedBeforeAi,
      extraction.redactionNote,
      job.document_id,
      userId,
    ]
  );

  const jobFinalStatus = extraction.ocrStatus === 'extraction_failed' ? 'failed' : 'completed';
  await pool.query(
    `UPDATE document_ai_jobs
     SET status = $1, error_code = $2, completed_at = NOW(), updated_at = NOW()
     WHERE id = $3 AND user_id = $4`,
    [jobFinalStatus, extraction.failureCode ?? null, jobId, userId]
  );

  return {
    ok: true,
    jobStatus: 'completed',
    document: updatedDoc.rows[0],
  };
}
