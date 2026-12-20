import { z } from 'zod';
import { scrubPii } from '../../services/piiScrubber';

export const SubmitReviewSchema = z.object({
  consultation_request_id: z.string().uuid(),
  appointment_rating: z.coerce.number().int().min(1).max(5),
  communication_rating: z.coerce.number().int().min(1).max(5),
  billing_transparency_rating: z.coerce.number().int().min(1).max(5),
  cleanliness_rating: z.coerce.number().int().min(1).max(5),
  overall_rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional().default(''),
});

export type SubmitReviewInput = z.infer<typeof SubmitReviewSchema>;

export const REVIEW_DISCLAIMER =
  'Verified service-experience ratings only — NOT clinical outcomes or medical quality.';

export function validateReviewSubmission(
  rawInput: unknown,
  consultationStatus: string | null
):
  | { ok: true; data: SubmitReviewInput; scrubbedComment: string }
  | { ok: false; code: 'INVALID_INPUT' | 'VERIFIED_VISIT_REQUIRED'; error: string } {
  if (consultationStatus !== 'completed') {
    return {
      ok: false,
      code: 'VERIFIED_VISIT_REQUIRED',
      error: 'Only completed consultation visits are eligible to submit a verified review.',
    };
  }

  const parsed = SubmitReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: parsed.error.issues[0]?.message ?? 'Invalid rating values (must be 1..5)',
    };
  }

  const scrubbed = scrubPii(parsed.data.comment ?? '');
  return {
    ok: true,
    data: parsed.data,
    scrubbedComment: scrubbed.scrubbedText,
  };
}
