import { z } from 'zod';

export const EstimateRequestSchema = z.object({
  serviceIds: z.array(z.string().uuid()).min(1).max(6),
  facilityId: z.string().uuid().optional().nullable(),
  cityTier: z.enum(['X', 'Y', 'Z']).default('Y'),
  accreditation: z.enum(['non_nabh', 'nabh_nabl', 'super_specialty', 'unknown']).default('nabh_nabl'),
  ward: z.enum(['general', 'semi_private', 'private', 'uniform']).default('semi_private'),
  complexityTier: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
  sessionRoles: z
    .array(
      z.enum([
        'primary',
        'second_same_session',
        'third_plus_same_session',
        'bilateral_second_side',
        'within_package_period',
      ])
    )
    .optional(),
  travelEstimateInr: z.coerce.number().nonnegative().max(1_000_000).optional().nullable(),
  quantities: z.array(z.coerce.number().int().min(1).max(100)).max(6).optional(),
  taxPct: z.coerce.number().min(0).max(30).default(0),
  discountInr: z.coerce.number().nonnegative().max(10_000_000).default(0),
});

export const RoomRentSimSchema = z.object({
  sumInsuredInr: z.coerce.number().positive(),
  roomCapMode: z.enum(['percent', 'rupee', 'no_limit']).default('percent'),
  roomCapValue: z.coerce.number().nonnegative().default(1),
  actualRoomTariffPerDay: z.coerce.number().nonnegative(),
  stayDays: z.coerce.number().int().min(1).max(90).default(3),
  associatedChargesInr: z.coerce.number().nonnegative().default(0),
  exemptChargesInr: z.coerce.number().nonnegative().default(0),
  nonPayablesInr: z.coerce.number().nonnegative().default(0),
  copayPct: z.coerce.number().min(0).max(100).default(0),
  hospitalUsesFlatPricing: z.boolean().default(false),
});

export const CreateCarePlanSchema = z.object({
  title: z.string().trim().min(2).max(160),
  facility_id: z.string().uuid().optional().nullable(),
  copilot_session_id: z.string().uuid().optional().nullable(),
  target_budget_inr: z.coerce.number().nonnegative().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        service_id: z.string().uuid().optional().nullable(),
        category: z
          .enum([
            'consultation',
            'diagnostic',
            'procedure',
            'medicine',
            'consumable',
            'room',
            'followup',
            'travel',
            'other',
          ])
          .default('procedure'),
        label: z.string().trim().min(1).max(200),
        estimated_min_inr: z.coerce.number().nonnegative().optional().nullable(),
        estimated_max_inr: z.coerce.number().nonnegative().optional().nullable(),
        actual_inr: z.coerce.number().nonnegative().optional().nullable(),
        price_source_type: z.string().trim().max(60).optional().nullable(),
        evidence_level: z.string().trim().max(20).optional().nullable(),
        due_date: z.string().trim().optional().nullable(),
        notes: z.string().trim().max(300).optional().nullable(),
      })
    )
    .optional()
    .default([]),
});

export const PatchCarePlanSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  target_budget_inr: z.coerce.number().nonnegative().optional().nullable(),
  status: z.enum(['active', 'completed', 'archived']).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const AddCarePlanItemSchema = z.object({
  service_id: z.string().uuid().optional().nullable(),
  category: z
    .enum([
      'consultation',
      'diagnostic',
      'procedure',
      'medicine',
      'consumable',
      'room',
      'followup',
      'travel',
      'other',
    ])
    .default('other'),
  label: z.string().trim().min(1).max(200),
  estimated_min_inr: z.coerce.number().nonnegative().optional().nullable(),
  estimated_max_inr: z.coerce.number().nonnegative().optional().nullable(),
  actual_inr: z.coerce.number().nonnegative().optional().nullable(),
  price_source_type: z.string().trim().max(60).optional().nullable(),
  evidence_level: z.string().trim().max(20).optional().nullable(),
  due_date: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const PatchCarePlanItemSchema = z.object({
  is_completed: z.boolean().optional(),
  actual_inr: z.coerce.number().nonnegative().optional().nullable(),
  due_date: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const CreateQuotationSchema = z.object({
  facility_id: z.string().uuid(),
  service_id: z.string().uuid().optional().nullable(),
  custom_service_label: z.string().trim().max(200).optional().nullable(),
  preferred_ward: z.enum(['general', 'semi_private', 'private', 'uniform']).default('semi_private'),
  notes: z.string().trim().max(500).optional().nullable(),
});
