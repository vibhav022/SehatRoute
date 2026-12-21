import { z } from 'zod';

export const DocTypeSchema = z.enum([
  'hospital_estimate',
  'hospital_bill',
  'prescription',
  'lab_report',
]);

export const DemoPresetSchema = z.object({
  preset: z.enum([
    'inflated_chole_estimate',
    'coronary_stent_bill',
    'rx_and_lab_sample',
  ]),
  language: z.enum(['en', 'hi']).default('en'),
});

const NullableTrimmedString = z
  .string()
  .trim()
  .transform((s) => (s.length > 0 ? s : null))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const NullableIsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const NullableNonNegativeNumber = z
  .number()
  .finite()
  .min(0)
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? null : v));

const NullableConfidence = z
  .number()
  .finite()
  .min(0)
  .max(1)
  .nullable()
  .optional()
  .transform((v) => (v === undefined ? null : v));

export const BillLineItemExtractSchema = z
  .object({
    id: z.string().trim().min(1),
    description: NullableTrimmedString,
    category: NullableTrimmedString,
    quantity: z
      .number()
      .finite()
      .min(0)
      .max(1000)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    unitAmountInr: NullableNonNegativeNumber,
    totalAmountInr: NullableNonNegativeNumber,
    confidence: NullableConfidence,
  })
  .strict();

export const PrescriptionItemExtractSchema = z
  .object({
    id: z.string().trim().min(1),
    itemType: z.enum(['test', 'procedure', 'medicine', 'followup', 'unknown']),
    name: NullableTrimmedString,
    strength: NullableTrimmedString,
    dosage: NullableTrimmedString,
    frequency: NullableTrimmedString,
    duration: NullableTrimmedString,
    route: NullableTrimmedString,
    instructions: NullableTrimmedString,
    notes: NullableTrimmedString,
    confidence: NullableConfidence,
  })
  .strict();

export const LabMetricExtractSchema = z
  .object({
    id: z.string().trim().min(1),
    testName: NullableTrimmedString,
    observedValue: NullableTrimmedString,
    unit: NullableTrimmedString,
    refRange: NullableTrimmedString,
    flag: z.enum(['normal', 'low', 'high', 'unknown']).default('unknown'),
    confidence: NullableConfidence,
  })
  .strict()
  .transform((m) => ({
    ...m,
    // Never label normal/low/high when observedValue or refRange is missing/unreadable
    flag: m.observedValue && m.refRange ? m.flag : ('unknown' as const),
  }));

export const ApplicabilityContextSchema = z.object({
  billingContext: z
    .enum(['cghs_beneficiary_empanelled', 'private_cash', 'private_insurance', 'unsure'])
    .default('private_cash'),
  cityTier: z.enum(['X', 'Y', 'Z']).default('Y'),
  accreditation: z
    .enum(['non_nabh', 'nabh_nabl', 'super_specialty', 'unknown'])
    .default('nabh_nabl'),
  ward: z.enum(['general', 'semi_private', 'private', 'uniform']).default('semi_private'),
});

export const ConfirmDocumentSchema = z.object({
  confirmedItems: z.array(z.record(z.unknown())).min(1).max(100),
  applicabilityContext: ApplicabilityContextSchema.optional(),
});

// Strict Gemini Multimodal Output Contracts (no fabricated defaults, extra fields rejected)
export const GeminiBillExtractSchema = z
  .object({
    facilityName: NullableTrimmedString,
    invoiceNumber: NullableTrimmedString,
    invoiceDate: NullableIsoDate,
    taxInr: NullableNonNegativeNumber,
    lineItems: z.array(BillLineItemExtractSchema),
  })
  .strict();

export const GeminiRxExtractSchema = z
  .object({
    patientName: NullableTrimmedString,
    doctorName: NullableTrimmedString,
    prescriptionDate: NullableIsoDate,
    reportedDiagnosis: NullableTrimmedString.optional(),
    prescriptionItems: z.array(PrescriptionItemExtractSchema),
    summaryEn: NullableTrimmedString.optional(),
    summaryHi: NullableTrimmedString.optional(),
    precautionsEn: z.array(z.string().trim().min(3)).max(6).default([]),
    precautionsHi: z.array(z.string().trim().min(3)).max(6).default([]),
    dietaryParhezEn: z.array(z.string().trim().min(3)).max(6).default([]),
    dietaryParhezHi: z.array(z.string().trim().min(3)).max(6).default([]),
    questionsForDoctorEn: z.array(z.string().trim().min(3)).max(5).default([]),
    questionsForDoctorHi: z.array(z.string().trim().min(3)).max(5).default([]),
  })
  .strict();

export const GeminiLabExtractSchema = z
  .object({
    patientName: NullableTrimmedString,
    labName: NullableTrimmedString,
    reportDate: NullableIsoDate,
    reportedDiagnosis: NullableTrimmedString.optional(),
    labMetrics: z.array(LabMetricExtractSchema),
    summaryEn: NullableTrimmedString,
    summaryHi: NullableTrimmedString,
    precautionsEn: z.array(z.string().trim().min(3)).max(6).default([]),
    precautionsHi: z.array(z.string().trim().min(3)).max(6).default([]),
    dietaryParhezEn: z.array(z.string().trim().min(3)).max(6).default([]),
    dietaryParhezHi: z.array(z.string().trim().min(3)).max(6).default([]),
    questionsForDoctorEn: z.array(z.string().trim().min(3)).max(5).default([]),
    questionsForDoctorHi: z.array(z.string().trim().min(3)).max(5).default([]),
  })
  .strict();

export const BILL_EXTRACT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    facilityName: { type: ['string', 'null'] },
    invoiceNumber: { type: ['string', 'null'] },
    invoiceDate: { type: ['string', 'null'] },
    taxInr: { type: ['number', 'null'] },
    lineItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          description: { type: ['string', 'null'] },
          category: { type: ['string', 'null'] },
          quantity: { type: ['number', 'null'] },
          unitAmountInr: { type: ['number', 'null'] },
          totalAmountInr: { type: ['number', 'null'] },
          confidence: { type: ['number', 'null'] },
        },
        required: ['id', 'description', 'quantity', 'unitAmountInr', 'totalAmountInr'],
      },
    },
  },
  required: ['lineItems'],
};

export const RX_EXTRACT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    patientName: { type: ['string', 'null'] },
    doctorName: { type: ['string', 'null'] },
    prescriptionDate: { type: ['string', 'null'] },
    reportedDiagnosis: { type: ['string', 'null'] },
    prescriptionItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          itemType: { type: 'string', enum: ['test', 'procedure', 'medicine', 'followup', 'unknown'] },
          name: { type: ['string', 'null'] },
          strength: { type: ['string', 'null'] },
          dosage: { type: ['string', 'null'] },
          frequency: { type: ['string', 'null'] },
          duration: { type: ['string', 'null'] },
          route: { type: ['string', 'null'] },
          instructions: { type: ['string', 'null'] },
          notes: { type: ['string', 'null'] },
          confidence: { type: ['number', 'null'] },
        },
        required: ['id', 'itemType', 'name'],
      },
    },
    summaryEn: { type: ['string', 'null'] },
    summaryHi: { type: ['string', 'null'] },
    precautionsEn: { type: 'array', items: { type: 'string' } },
    precautionsHi: { type: 'array', items: { type: 'string' } },
    dietaryParhezEn: { type: 'array', items: { type: 'string' } },
    dietaryParhezHi: { type: 'array', items: { type: 'string' } },
    questionsForDoctorEn: { type: 'array', items: { type: 'string' } },
    questionsForDoctorHi: { type: 'array', items: { type: 'string' } },
  },
  required: ['prescriptionItems'],
};

export const LAB_EXTRACT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    patientName: { type: ['string', 'null'] },
    labName: { type: ['string', 'null'] },
    reportDate: { type: ['string', 'null'] },
    reportedDiagnosis: { type: ['string', 'null'] },
    labMetrics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          testName: { type: ['string', 'null'] },
          observedValue: { type: ['string', 'null'] },
          unit: { type: ['string', 'null'] },
          refRange: { type: ['string', 'null'] },
          flag: { type: 'string', enum: ['normal', 'low', 'high', 'unknown'] },
          confidence: { type: ['number', 'null'] },
        },
        required: ['id', 'testName', 'observedValue', 'flag'],
      },
    },
    summaryEn: { type: ['string', 'null'] },
    summaryHi: { type: ['string', 'null'] },
    precautionsEn: { type: 'array', items: { type: 'string' } },
    precautionsHi: { type: 'array', items: { type: 'string' } },
    dietaryParhezEn: { type: 'array', items: { type: 'string' } },
    dietaryParhezHi: { type: 'array', items: { type: 'string' } },
    questionsForDoctorEn: { type: 'array', items: { type: 'string' } },
    questionsForDoctorHi: { type: 'array', items: { type: 'string' } },
  },
  required: ['labMetrics'],
};
