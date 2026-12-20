import { z } from 'zod';

export const FamilyScopeSchema = z.enum(['care_plans', 'documents_metadata', 'reminders']);

export const CreateFamilyMemberSchema = z.object({
  member_name: z.string().trim().min(2).max(120),
  relationship: z.enum(['parent', 'spouse', 'child', 'sibling', 'guardian_dependent', 'other']),
  is_adult: z.boolean().default(true),
  linked_email: z.string().trim().email().toLowerCase().optional().nullable(),
  allowed_scopes: z.array(FamilyScopeSchema).default(['care_plans']),
  guardian_responsibility_confirmed: z.boolean().default(false),
  notes: z.string().trim().max(300).optional().nullable(),
});

export type CreateFamilyMemberInput = z.infer<typeof CreateFamilyMemberSchema>;

export function resolveInitialFamilyShareStatus(input: CreateFamilyMemberInput):
  | { ok: true; shareStatus: 'pending_consent' | 'dependent_managed' }
  | { ok: false; error: string } {
  if (input.is_adult) {
    // Adult members NEVER receive automatic active sharing; explicit opt-in consent is mandatory.
    return { ok: true, shareStatus: 'pending_consent' };
  }

  if (!input.guardian_responsibility_confirmed) {
    return {
      ok: false,
      error: 'Guardian responsibility confirmation is required to manage a minor dependent profile.',
    };
  }

  return { ok: true, shareStatus: 'dependent_managed' };
}

export function canShareItemWithMember(
  shareStatus: string,
  revokedAt: string | Date | null,
  allowedScopes: string[],
  itemType: 'care_plan' | 'document'
): { ok: true } | { ok: false; error: string } {
  if (revokedAt !== null) {
    return { ok: false, error: 'Family sharing for this member has been revoked.' };
  }
  if (shareStatus !== 'active' && shareStatus !== 'dependent_managed') {
    return {
      ok: false,
      error: 'Explicit adult consent is required before sharing care plans or document metadata.',
    };
  }
  const neededScope = itemType === 'care_plan' ? 'care_plans' : 'documents_metadata';
  if (!allowedScopes.includes(neededScope)) {
    return {
      ok: false,
      error: `Scope "${neededScope}" is not enabled for this family member.`,
    };
  }
  return { ok: true };
}
