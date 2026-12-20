import { z } from 'zod';

export const ALLOWED_SPECIALTIES = [
  'General Medicine',
  'General Surgery',
  'Gastroenterology',
  'Cardiology',
  'Orthopaedics',
  'Obstetrics & Gynaecology',
  'Ophthalmology',
  'Pathology',
  'Radiology',
  'Paediatrics',
  'ENT',
  'Dermatology',
  'Neurology',
] as const;

export const LocationPayloadSchema = z.object({
  mode: z.enum(['gps', 'manual', 'skipped']),
  lat: z.number().optional().nullable(),
  lng: z.number().optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  area: z.string().trim().max(120).optional().nullable(),
  pincode: z.string().trim().max(12).optional().nullable(),
});

export const CreateSessionSchema = z.object({
  language: z.enum(['en', 'hi']).default('en'),
  location: LocationPayloadSchema.optional(),
});

export const SendMessageSchema = z.object({
  sessionId: z.string().uuid(),
  message: z.string().trim().min(1).max(1200),
  inputMethod: z.enum(['text', 'voice']).default('text'),
  language: z.enum(['en', 'hi']).default('en'),
  location: LocationPayloadSchema.optional(),
  aiConsentGranted: z.boolean().optional(),
});

export const SaveLocationSchema = z.object({
  sessionId: z.string().uuid(),
  location: LocationPayloadSchema,
});

export const ConfirmSessionSchema = z.object({
  sessionId: z.string().uuid(),
  conditionType: z.enum(['symptom', 'reported_diagnosis', 'routine_test', 'unspecified']),
  reportedConditionOrSymptom: z.string().trim().min(1).max(400),
  suggestedSpecialties: z.array(z.string().trim().min(1).max(100)).min(1).max(5),
  matchedServiceIds: z.array(z.string().uuid()).max(20),
  location: LocationPayloadSchema,
  preferences: z.object({
    budgetMaxInr: z.coerce.number().positive().optional().nullable(),
    maxDistanceKm: z.coerce.number().positive().optional().nullable(),
    schemePreference: z
      .enum(['any', 'pmjay', 'cghs', 'private_insurance', 'self_pay'])
      .default('any'),
    hasExistingPrescription: z.boolean().default(false),
    urgency: z.enum(['routine', 'soon', 'urgent_non_emergency']).default('soon'),
    age70Plus: z.boolean().default(false),
  }),
});

export const LlmExtractionSchema = z.object({
  intent: z.enum(['find_care', 'existing_diagnosis_navigation', 'cost_estimate', 'general_info']),
  conditionType: z.enum(['symptom', 'reported_diagnosis', 'routine_test', 'unspecified']),
  extractedConditionOrSymptom: z.string().trim().min(1).max(300),
  isDoctorDiagnosedStatement: z.boolean(),
  mentionedCityOrArea: z.string().trim().max(100).nullable(),
  suggestedSpecialties: z.array(z.string().trim().min(1)).min(1).max(3),
  searchKeywords: z.array(z.string().trim().min(1)).min(1).max(6),
  followUpQuestions: z.array(z.string().trim().min(1)).min(1).max(3),
  guidanceReply: z.string().trim().min(10).max(900),
  safetyReminder: z.string().trim().min(5).max(300),
});

export type LlmExtraction = z.infer<typeof LlmExtractionSchema>;

export const LLM_EXTRACTION_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    intent: {
      type: 'string',
      enum: ['find_care', 'existing_diagnosis_navigation', 'cost_estimate', 'general_info'],
    },
    conditionType: {
      type: 'string',
      enum: ['symptom', 'reported_diagnosis', 'routine_test', 'unspecified'],
    },
    extractedConditionOrSymptom: { type: 'string' },
    isDoctorDiagnosedStatement: { type: 'boolean' },
    mentionedCityOrArea: { type: ['string', 'null'] },
    suggestedSpecialties: {
      type: 'array',
      items: { type: 'string' },
    },
    searchKeywords: {
      type: 'array',
      items: { type: 'string' },
    },
    followUpQuestions: {
      type: 'array',
      items: { type: 'string' },
    },
    guidanceReply: { type: 'string' },
    safetyReminder: { type: 'string' },
  },
  required: [
    'intent',
    'conditionType',
    'extractedConditionOrSymptom',
    'isDoctorDiagnosedStatement',
    'mentionedCityOrArea',
    'suggestedSpecialties',
    'searchKeywords',
    'followUpQuestions',
    'guidanceReply',
    'safetyReminder',
  ],
};
