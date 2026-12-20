import { Download, Lock, Share2, ShieldAlert, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';

interface VaultDocument {
  id: string;
  doc_type: string;
  original_filename: string;
  ocr_status: string;
  is_demo_sample: boolean;
  active_shares_count: number;
  downloadUrl: string | null;
  created_at: string;
}

interface DocumentShare {
  id: string;
  document_id: string;
  original_filename: string;
  facility_name: string | null;
  purpose_note: string;
  expires_at: string;
  revoked_at: string | null;
  shareStatus: 'active' | 'expired' | 'revoked';
}

interface FacilityOption {
  id: string;
  name: string;
}

const SHARE_BADGE: Record<string, DataBadgeVariant> = {
  active: 'approved',
  expired: 'outdated',
  revoked: 'rejected',
};

export function MedicalVaultPage() {
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = useState<'docs' | 'shares' | 'profile'>('docs');
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [shares, setShares] = useState<DocumentShare[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);

  // Share modal
  const [shareDoc, setShareDoc] = useState<VaultDocument | null>(null);
  const [targetFacilityId, setTargetFacilityId] = useState('');
  const [ttlHours, setTtlHours] = useState<24 | 72 | 168>(72);
  const [shareError, setShareError] = useState<string | null>(null);

  // Health Profile
  const [profileConsentGranted, setProfileConsentGranted] = useState(false);
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [chronic, setChronic] = useState('');
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [dRes, sRes, pRes, fRes] = await Promise.all([
        apiFetch<{ documents: VaultDocument[] }>('/api/vault/documents'),
        apiFetch<{ shares: DocumentShare[] }>('/api/vault/shares'),
        apiFetch<{
          consentGranted: boolean;
          profile: {
            blood_group?: string;
            allergies_text?: string;
            chronic_conditions_text?: string;
            emergency_contact_name?: string;
            emergency_contact_phone?: string;
          } | null;
        }>('/api/vault/profile'),
        apiFetch<{ facilities: FacilityOption[] }>('/api/facilities'),
      ]);
      setDocs(dRes.documents);
      setShares(sRes.shares);
      setFacilities(fRes.facilities);
      if (!targetFacilityId && fRes.facilities[0]) setTargetFacilityId(fRes.facilities[0].id);

      setProfileConsentGranted(pRes.consentGranted);
      if (pRes.profile) {
        setBloodGroup(pRes.profile.blood_group ?? '');
        setAllergies(pRes.profile.allergies_text ?? '');
        setChronic(pRes.profile.chronic_conditions_text ?? '');
        setEcName(pRes.profile.emergency_contact_name ?? '');
        setEcPhone(pRes.profile.emergency_contact_phone ?? '');
      }
    } catch {
      // ignore when DB offline
    }
  }, [isAuthenticated, targetFacilityId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
        <Lock className="w-8 h-8 text-teal-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Private Medical Vault</h1>
        <p className="text-sm text-slate-600">
          Sign in to manage your private documents, time-limited doctor shares, and consent-gated
          health history.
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
          <h1 className="text-2xl font-bold text-slate-900">Medical Document Vault</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Private document storage, revocable time-limited sharing, and optional health history.
          </p>
        </div>
        <Link
          to="/app/documents"
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          Upload New Document
        </Link>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: 'docs' as const, label: `My Documents (${docs.length})` },
          { id: 'shares' as const, label: `Shared Access (${shares.length})` },
          { id: 'profile' as const, label: 'Health Profile' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'docs' && (
        <div className="space-y-3">
          {docs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No documents in your Vault yet. Upload bills, prescriptions, or lab reports in BillXray.
            </div>
          ) : (
            docs.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{d.original_filename}</span>
                    {d.is_demo_sample && <DataBadge variant="demo" />}
                  </div>
                  <p className="text-slate-500">
                    {d.doc_type} • Status: {d.ocr_status} • Active Shares: {d.active_shares_count}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {d.downloadUrl && (
                    <a
                      href={d.downloadUrl}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShareDoc(d);
                      setShareError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/documents/${d.id}`, { method: 'DELETE' });
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'shares' && (
        <div className="space-y-3">
          {shares.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No shared document links created yet.
            </div>
          ) : (
            shares.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{s.original_filename}</span>
                    <DataBadge variant={SHARE_BADGE[s.shareStatus] ?? 'pending'} />
                  </div>
                  <p className="text-slate-600">
                    Shared with: <strong>{s.facility_name ?? 'Facility'}</strong> • Expires:{' '}
                    {new Date(s.expires_at).toLocaleString()}
                  </p>
                </div>

                {s.shareStatus === 'active' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/vault/shares/${s.id}`, { method: 'DELETE' });
                      await loadAll();
                    }}
                    className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
                  >
                    Revoke Immediately
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="max-w-2xl space-y-4">
          {!profileConsentGranted && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Health Profile Consent Disabled:</strong> Enable &ldquo;Health Profile
                Storage&rdquo; in{' '}
                <Link to="/privacy-consent" className="font-bold underline">
                  Privacy & Consent
                </Link>{' '}
                before saving personal medical history.
              </div>
            </div>
          )}

          {profileMsg && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
              {profileMsg}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setProfileMsg(null);
              try {
                await apiFetch('/api/vault/profile', {
                  method: 'PUT',
                  body: JSON.stringify({
                    blood_group: bloodGroup || null,
                    allergies_text: allergies || null,
                    chronic_conditions_text: chronic || null,
                    emergency_contact_name: ecName || null,
                    emergency_contact_phone: ecPhone || null,
                  }),
                });
                setProfileMsg('Personal Health History saved.');
              } catch (err) {
                setProfileMsg(err instanceof ApiError ? err.message : 'Failed to save profile');
              }
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                <input
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  placeholder="e.g. O+"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Emergency Contact Name
                </label>
                <input
                  value={ecName}
                  onChange={(e) => setEcName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Emergency Contact Phone
              </label>
              <input
                value={ecPhone}
                onChange={(e) => setEcPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Known Allergies</label>
              <textarea
                rows={2}
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Chronic Conditions
              </label>
              <textarea
                rows={2}
                value={chronic}
                onChange={(e) => setChronic(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={!profileConsentGranted}
              className="rounded-xl bg-teal-600 px-5 py-2.5 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              Save Health History
            </button>
          </form>
        </div>
      )}

      {shareDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs">
            <h2 className="text-base font-bold text-slate-900">
              Share Document: {shareDoc.original_filename}
            </h2>
            {shareError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">
                {shareError}
              </div>
            )}
            <select
              value={targetFacilityId}
              onChange={(e) => setTargetFacilityId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <select
              value={ttlHours}
              onChange={(e) => setTtlHours(Number(e.target.value) as 24 | 72 | 168)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            >
              <option value={24}>24 Hours</option>
              <option value={72}>72 Hours</option>
              <option value={168}>7 Days</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShareDoc(null)}
                className="rounded-xl border border-slate-200 px-4 py-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiFetch('/api/vault/shares', {
                      method: 'POST',
                      body: JSON.stringify({
                        documentId: shareDoc.id,
                        sharedWithFacilityId: targetFacilityId,
                        ttlHours,
                      }),
                    });
                    setShareDoc(null);
                    await loadAll();
                    setTab('shares');
                  } catch (err) {
                    setShareError(err instanceof ApiError ? err.message : 'Unable to share');
                  }
                }}
                className="rounded-xl bg-teal-600 px-4 py-2 font-semibold text-white"
              >
                Grant Time-Limited Access
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
