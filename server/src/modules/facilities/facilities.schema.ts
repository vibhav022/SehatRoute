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

const optionalLat = optionalNumber.refine(
  (v) => v === undefined || (v >= -90 && v <= 90),
  'Latitude must be between -90 and 90',
);
const optionalLng = optionalNumber.refine(
  (v) => v === undefined || (v >= -180 && v <= 180),
  'Longitude must be between -180 and 180',
);

export const FacilitySearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  type: z.enum(['all', 'hospital', 'clinic', 'diagnostic_center']).optional().default('all'),
  specialty: z.string().trim().max(120).optional().default(''),
  serviceIds: z.string().trim().max(1000).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  lat: optionalLat,
  lng: optionalLng,
  maxDistanceKm: optionalNumber,
  budgetMaxInr: optionalNumber,
  accreditation: z.string().trim().max(60).optional().default(''),
  pmjay: boolQuery,
  emergency: boolQuery,
  includePending: boolQuery,
  includeDemo: boolQuery,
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
  lat: optionalLat,
  lng: optionalLng,
  maxDistanceKm: optionalNumber,
  sortBy: z.enum(['name', 'distance']).optional().default('name'),
  verifiedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v !== 'false'),
  includeDemo: boolQuery,
});

export type FacilitySearchQuery = z.infer<typeof FacilitySearchQuerySchema>;
export type CompareFacilitiesInput = z.infer<typeof CompareFacilitiesSchema>;
export type DoctorSearchQuery = z.infer<typeof DoctorSearchQuerySchema>;
