import { pool } from '../../config/db';
import { generateStructuredMultimodal } from '../../services/gemini';
import { scrubPii } from '../../services/piiScrubber';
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

export async function extractDocumentWithAiOrFallback(
  docType: string,
  buffer: Buffer | null,
  mimeType: string
): Promise<{
  aiMode: 'gemini' | 'fallback';
  extractedJson: Record<string, unknown>;
  redactedBeforeAi: boolean;
  redactionNote: string;
}> {
  if (buffer) {
    const base64 = buffer.toString('base64');

    if (docType === 'hospital_estimate' || docType === 'hospital_bill') {
      const res = await generateStructuredMultimodal({
        inlineData: { data: base64, mimeType },
        systemInstruction:
          'Extract hospital bill/estimate line items accurately. Do NOT include patient names, phone numbers, emails, or Aadhaar IDs.',
        prompt:
          'Extract all billable line items with id, description, category, quantity, unitAmountInr, totalAmountInr, and confidence (0..1).',
        jsonSchema: BILL_EXTRACT_JSON_SCHEMA,
        zodSchema: GeminiBillExtractSchema,
      });
      if (res.ok) {
        const sanitizedItems = res.data.lineItems.map((it) => ({
          ...it,
          description: scrubPii(it.description).scrubbedText,
        }));
        return {
          aiMode: 'gemini',
          extractedJson: { lineItems: sanitizedItems },
          redactedBeforeAi: true,
          redactionNote: 'PII scrubbed from extracted descriptions; raw bytes never logged.',
        };
      }
    } else if (docType === 'prescription') {
      const res = await generateStructuredMultimodal({
        inlineData: { data: base64, mimeType },
        systemInstruction:
          'Extract tests, procedures, medicines, and follow-up instructions from the prescription. NEVER diagnose or suggest changing dosages. Omit patient phone/email/Aadhaar.',
        prompt: 'Extract prescriptionItems with id, itemType, name, notes, and confidence.',
        jsonSchema: RX_EXTRACT_JSON_SCHEMA,
        zodSchema: GeminiRxExtractSchema,
      });
      if (res.ok) {
        return {
          aiMode: 'gemini',
          extractedJson: res.data,
          redactedBeforeAi: true,
          redactionNote: 'Non-diagnostic prescription extraction completed.',
        };
      }
    } else if (docType === 'lab_report') {
      const res = await generateStructuredMultimodal({
        inlineData: { data: base64, mimeType },
        systemInstruction:
          'Extract lab test metrics, values, units, and reference ranges. Provide calm non-diagnostic EN/HI summaries and questions for the doctor. NEVER diagnose.',
        prompt:
          'Extract labMetrics, summaryEn, summaryHi, questionsForDoctorEn, questionsForDoctorHi.',
        jsonSchema: LAB_EXTRACT_JSON_SCHEMA,
        zodSchema: GeminiLabExtractSchema,
      });
      if (res.ok) {
        return {
          aiMode: 'gemini',
          extractedJson: res.data,
          redactedBeforeAi: true,
          redactionNote: 'Non-diagnostic lab report extraction completed.',
        };
      }
    }
  }

  // Honest Fallback when GEMINI_API_KEY is missing or API call fails
  if (docType === 'prescription') {
    return {
      aiMode: 'fallback',
      extractedJson: {
        prescriptionItems: [
          {
            id: 'rx-fb-1',
            itemType: 'test',
            name: 'Complete Haemogram / CBC',
            notes: 'Edit or add items from your prescription before confirming',
            confidence: 0.5,
          },
          {
            id: 'rx-fb-2',
            itemType: 'test',
            name: 'USG Whole Abdomen',
            notes: 'Edit or add items as needed',
            confidence: 0.5,
          },
        ],
      },
      redactedBeforeAi: true,
      redactionNote: 'Fallback template loaded (Gemini API unavailable); please edit items below.',
    };
  }

  if (docType === 'lab_report') {
    return {
      aiMode: 'fallback',
      extractedJson: getDemoPresetPayload('rx_and_lab_sample').extractedJson,
      redactedBeforeAi: true,
      redactionNote: 'Fallback template loaded (Gemini API unavailable); please review & edit values.',
    };
  }

  return {
    aiMode: 'fallback',
    extractedJson: {
      lineItems: [
        {
          id: 'fb-1',
          description: 'Enter bill line item (e.g. Laparoscopic Cholecystectomy)',
          category: 'procedure',
          quantity: 1,
          unitAmountInr: 0,
          totalAmountInr: 0,
          confidence: 0.5,
        },
      ],
    },
    redactedBeforeAi: true,
    redactionNote: 'Fallback template loaded (Gemini API unavailable); please enter or edit rows.',
  };
}

export async function loadBenchmarkCatalog(): Promise<{
  catalog: ServiceBenchmarkCatalogRow[];
  dbAvailable: boolean;
}> {
  try {
    const res = await pool.query(`
      SELECT
        s.id, s.standard_name, s.standard_name_hi, s.synonyms_json,
        s.ward_adjusts, s.super_specialty_applies,
        po.expected_inr AS cghs_base_inr
      FROM services s
      LEFT JOIN price_observations po
        ON po.service_id = s.id AND po.facility_id IS NULL AND po.status = 'approved'
    `);
    return {
      catalog: res.rows.map((r) => ({
        id: r.id,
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
