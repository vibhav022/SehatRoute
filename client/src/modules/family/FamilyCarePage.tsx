import { Lock, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';

interface FamilyMember {
  id: string;
  member_name: string;
  relationship: string;
  is_adult: boolean;
  linked_email: string | null;
  share_status: 'dependent_managed' | 'pending_consent' | 'active' | 'revoked';
  allowed_scopes_json: string[];
  sharedItems: Array<{ id: string; item_type: string; label: string }>;
}

interface IncomingInvite {
  id: string;
  owner_name: string;
  owner_email: string;
  relationship: string;
  share_status: string;
  allowed_scopes_json: string[];
}

const SHARE_BADGE: Record<string, DataBadgeVariant> = {
  active: 'approved',
  dependent_managed: 'verified',
  pending_consent: 'pending',
  revoked: 'rejected',
};

export function FamilyCarePage() {
  const { isAuthenticated } = useAuth();
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [invites, setInvites] = useState<IncomingInvite[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  // Add member form
  const [memberName, setMemberName] = useState('');
  const [relationship, setRelationship] = useState<'parent' | 'spouse' | 'child' | 'sibling' | 'guardian_dependent' | 'other'>('parent');
  const [isAdult, setIsAdult] = useState(true);
  const [linkedEmail, setLinkedEmail] = useState('');
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFamily = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiFetch<{ members: FamilyMember[]; incomingInvites: IncomingInvite[] }>(
        '/api/family'
      );
      setMembers(res.members);
      setInvites(res.incomingInvites);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadFamily();
  }, [loadFamily]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
        <Lock className="w-8 h-8 text-teal-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Family Care Profiles</h1>
        <p className="text-sm text-slate-600">
          Sign in to manage dependent profiles and consent-gated family CareBasket sharing.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Family Care</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Manage dependent profiles and explicit opt-in CareBasket sharing across family adults.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setModalOpen(true);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" /> Add Family Member
        </button>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 flex items-center gap-2 text-xs text-teal-950">
        <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
        <span>
          Adult family members NEVER receive automatic access to each other&apos;s medical history
          — explicit opt-in consent is required.
        </span>
      </div>

      {/* Incoming Consent Invites */}
      {invites.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
          <h2 className="text-sm font-bold text-amber-950">Incoming Family Sharing Invites</h2>
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="rounded-xl border border-amber-200 bg-white p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {inv.owner_name} ({inv.owner_email})
                </p>
                <p className="text-slate-600 capitalize">
                  Relationship: {inv.relationship} • Scopes:{' '}
                  {(inv.allowed_scopes_json ?? []).join(', ')}
                </p>
              </div>
              <div className="flex gap-2">
                {inv.share_status === 'pending_consent' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/family/${inv.id}/accept`, { method: 'PATCH' });
                      await loadFamily();
                    }}
                    className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white"
                  >
                    Accept Sharing
                  </button>
                ) : (
                  <DataBadge variant="approved" customLabel="Active" />
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/family/${inv.id}/permissions`, {
                      method: 'PATCH',
                      body: JSON.stringify({ revoke: true }),
                    });
                    await loadFamily();
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-800"
                >
                  Decline / Revoke
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Owned Family Profiles */}
      {members.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
          <Users className="w-7 h-7 text-teal-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">No family members added yet</p>
          <p className="text-xs text-slate-500">
            Add a parent, spouse, or dependent child to coordinate CareBasket plans safely.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{m.member_name}</span>
                    <DataBadge variant={SHARE_BADGE[m.share_status] ?? 'pending'} />
                  </div>
                  <p className="text-slate-500 capitalize mt-0.5">
                    {m.relationship.replace('_', ' ')} • {m.is_adult ? 'Adult' : 'Minor Dependent'}
                    {m.linked_email ? ` • ${m.linked_email}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/family/${m.id}`, { method: 'DELETE' });
                    await loadFamily();
                  }}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(m.allowed_scopes_json ?? []).map((sc) => (
                  <span
                    key={sc}
                    className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {sc}
                  </span>
                ))}
              </div>

              {m.sharedItems.length > 0 && (
                <div className="rounded-xl bg-canvas border border-slate-200 p-2.5 space-y-1">
                  <p className="font-semibold text-slate-700">Shared Items:</p>
                  {m.sharedItems.map((si) => (
                    <p key={si.id} className="text-slate-600">
                      • {si.item_type}: {si.label}
                    </p>
                  ))}
                </div>
              )}

              {m.share_status !== 'revoked' && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/family/${m.id}/permissions`, {
                      method: 'PATCH',
                      body: JSON.stringify({ revoke: true }),
                    });
                    await loadFamily();
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-800"
                >
                  Revoke Immediately
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Family Member Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Add Family Member</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">
                {error}
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                try {
                  await apiFetch('/api/family', {
                    method: 'POST',
                    body: JSON.stringify({
                      member_name: memberName,
                      relationship,
                      is_adult: isAdult,
                      linked_email: linkedEmail || null,
                      allowed_scopes: ['care_plans', 'reminders'],
                      guardian_responsibility_confirmed: guardianConfirmed,
                    }),
                  });
                  setModalOpen(false);
                  setMemberName('');
                  setLinkedEmail('');
                  await loadFamily();
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : 'Unable to add member');
                }
              }}
              className="space-y-3"
            >
              <input
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Member Name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value as typeof relationship)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="parent">Parent</option>
                <option value="spouse">Spouse</option>
                <option value="child">Child</option>
                <option value="sibling">Sibling</option>
                <option value="guardian_dependent">Guardian Dependent</option>
              </select>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAdult}
                  onChange={(e) => setIsAdult(e.target.checked)}
                />
                <span>Adult (18+) — requires explicit opt-in consent before sharing</span>
              </label>

              {isAdult ? (
                <input
                  type="email"
                  value={linkedEmail}
                  onChange={(e) => setLinkedEmail(e.target.value)}
                  placeholder="Linked Adult Email (for consent invite)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              ) : (
                <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={guardianConfirmed}
                    onChange={(e) => setGuardianConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I confirm legal parent/guardian responsibility for this minor dependent.</span>
                </label>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Save Family Profile
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
