import { z } from 'zod';

const boolQuery = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => v === 'true');

const optionalNumber = z
  .string()
  .optional()
  .transform((v) => {
    if (!v || v.trim() === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  });

export const FacilitySearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  type: z.enum(['all', 'hospital', 'clinic', 'diagnostic_center']).optional().default('all'),
  specialty: z.string().trim().max(120).optional().default(''),
  serviceIds: z.string().trim().max(1000).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  lat: optionalNumber,
  lng: optionalNumber,
  maxDistanceKm: optionalNumber,
  budgetMaxInr: optionalNumber,
  accreditation: z.string().trim().max(60).optional().default(''),
  pmjay: boolQuery,
  emergency: boolQuery,
  includePending: boolQuery,
  weightService: optionalNumber,
  weightPrice: optionalNumber,
  weightDistance: optionalNumber,
  weightEvidence: optionalNumber,
  sortBy: z.enum(['match', 'distance', 'price_low', 'evidence']).optional().default('match'),
});

export const CompareFacilitiesSchema = z.object({
  facilityIds: z.array(z.string().uuid()).min(2).max(4),
  serviceIds: z.array(z.string().uuid()).optional().default([]),
  lat: z.number().optional().nullable(),
  lng: z.number().optional().nullable(),
});

export const DoctorSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  specialty: z.string().trim().max(120).optional().default(''),
  facilityId: z.string().uuid().optional(),
  city: z.string().trim().max(80).optional().default(''),
  verifiedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v !== 'false'),
});

export type FacilitySearchQuery = z.infer<typeof FacilitySearchQuerySchema>;
export type CompareFacilitiesInput = z.infer<typeof CompareFacilitiesSchema>;
export type DoctorSearchQuery = z.infer<typeof DoctorSearchQuerySchema>;
