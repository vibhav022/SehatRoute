import { z } from 'zod';
import { scrubPii } from '../../services/piiScrubber';

export const TelemedicineRequestInputSchema = z.object({
  slotId: z.string().uuid(),
  patientNameConfirmed: z.string().trim().min(2).max(140),
  patientAgeConfirmed: z.coerce.number().int().min(0).max(120),
  initiatedBy: z.enum(['patient', 'caregiver']).default('patient'),
  guardianName: z.string().trim().max(140).optional().nullable(),
  consentRecorded: z.boolean().default(true),
  reasonSummary: z.string().trim().max(600).optional().default(''),
  attachDocumentIds: z.array(z.string().uuid()).max(5).optional().default([]),
  shareTtlHours: z.coerce.number().refine((v) => [24, 72, 168].includes(v), {
    message: 'shareTtlHours must be 24, 72, or 168',
  }).optional().default(72),
});

export type TelemedicineRequestInput = z.infer<typeof TelemedicineRequestInputSchema>;

export const ProviderSlotCreateSchema = z
  .object({
    doctor_id: z.string().uuid(),
    slot_date: z.string().trim().min(8),
    start_time: z.string().trim().min(4).max(10),
    end_time: z.string().trim().min(4).max(10),
    mode: z.enum(['in_person', 'video', 'audio']),
    is_free_offer: z.boolean().default(false),
    fee_inr: z.coerce.number().nonnegative().optional().nullable(),
    terms_note: z.string().trim().max(240).optional().nullable(),
  })
  .refine(
    (d) => {
      if (d.is_free_offer) {
        return d.fee_inr === 0 || d.fee_inr === null || d.fee_inr === undefined;
      }
      return d.fee_inr === null || d.fee_inr === undefined || d.fee_inr > 0;
    },
    {
      message: 'fee_inr must be 0 when is_free_offer=true, or positive/null for non-free slots',
    }
  );

export const TELEMEDICINE_GUIDELINE_REMINDER =
  'Only a Registered Medical Practitioner may diagnose, counsel, or prescribe. Schedule X, narcotic, and psychotropic medicines cannot be prescribed via telemedicine.';

export function validateTelemedicineGuidelines(input: TelemedicineRequestInput):
  | { ok: true; scrubbedReason: string; consentNote: string }
  | { ok: false; error: string } {
  if (!input.patientNameConfirmed.trim()) {
    return { ok: false, error: 'Patient name confirmation is required.' };
  }

  if (input.patientAgeConfirmed < 18 && (!input.guardianName || !input.guardianName.trim())) {
    return {
      ok: false,
      error:
        'Telemedicine Practice Guidelines (2020): An adult guardian name is required for patients under 18.',
    };
  }

  if (input.initiatedBy === 'caregiver' && !input.consentRecorded) {
    return {
      ok: false,
      error:
        'Telemedicine Practice Guidelines (2020): Explicit patient consent is required when a caregiver initiates the request.',
    };
  }

  const scrubbed = scrubPii(input.reasonSummary ?? '');
  const consentNote =
    input.initiatedBy === 'caregiver'
      ? 'Explicit caregiver-initiated consent recorded by requester.'
      : 'Implied patient-initiated consent recorded.';

  return {
    ok: true,
    scrubbedReason: scrubbed.scrubbedText,
    consentNote,
  };
}
