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

export const BillLineItemSchema = z.object({
  id: z.string().min(1),
  description: z.string().trim().min(1).max(240),
  category: z.string().trim().max(60).optional().default('other'),
  quantity: z.coerce.number().min(1).max(100).default(1),
  unitAmountInr: z.coerce.number().nonnegative(),
  totalAmountInr: z.coerce.number().nonnegative(),
  confidence: z.number().min(0).max(1).optional().default(0.9),
});

export const PrescriptionItemSchema = z.object({
  id: z.string().min(1),
  itemType: z.enum(['test', 'procedure', 'medicine', 'followup']),
  name: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(300).optional().default(''),
  confidence: z.number().min(0).max(1).optional().default(0.9),
});

export const LabMetricSchema = z.object({
  id: z.string().min(1),
  testName: z.string().trim().min(1).max(160),
  observedValue: z.string().trim().min(1).max(60),
  unit: z.string().trim().max(40).optional().default(''),
  refRange: z.string().trim().max(80).optional().default(''),
  flag: z.enum(['normal', 'low', 'high', 'unknown']).default('unknown'),
});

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

// Gemini Multimodal Output Contracts
export const GeminiBillExtractSchema = z.object({
  lineItems: z.array(BillLineItemSchema).min(1),
});

export const GeminiRxExtractSchema = z.object({
  prescriptionItems: z.array(PrescriptionItemSchema).min(1),
});

export const GeminiLabExtractSchema = z.object({
  labMetrics: z.array(LabMetricSchema).min(1),
  summaryEn: z.string().min(10).max(800),
  summaryHi: z.string().min(10).max(800),
  questionsForDoctorEn: z.array(z.string().min(3)).min(1).max(5),
  questionsForDoctorHi: z.array(z.string().min(3)).min(1).max(5),
});

export const BILL_EXTRACT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    lineItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          description: { type: 'string' },
          category: { type: 'string' },
          quantity: { type: 'number' },
          unitAmountInr: { type: 'number' },
          totalAmountInr: { type: 'number' },
          confidence: { type: 'number' },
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
    prescriptionItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          itemType: { type: 'string', enum: ['test', 'procedure', 'medicine', 'followup'] },
          name: { type: 'string' },
          notes: { type: 'string' },
          confidence: { type: 'number' },
        },
        required: ['id', 'itemType', 'name'],
      },
    },
  },
  required: ['prescriptionItems'],
};

export const LAB_EXTRACT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    labMetrics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          testName: { type: 'string' },
          observedValue: { type: 'string' },
          unit: { type: 'string' },
          refRange: { type: 'string' },
          flag: { type: 'string', enum: ['normal', 'low', 'high', 'unknown'] },
        },
        required: ['id', 'testName', 'observedValue', 'flag'],
      },
    },
    summaryEn: { type: 'string' },
    summaryHi: { type: 'string' },
    questionsForDoctorEn: { type: 'array', items: { type: 'string' } },
    questionsForDoctorHi: { type: 'array', items: { type: 'string' } },
  },
  required: ['labMetrics', 'summaryEn', 'summaryHi', 'questionsForDoctorEn', 'questionsForDoctorHi'],
};
