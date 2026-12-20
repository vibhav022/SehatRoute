import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface AdminScheme {
  id: string;
  code: string;
  name: string;
  jurisdiction: string;
  state_name: string | null;
  max_cover_inr: string | null;
  verification_status: DataBadgeVariant;
  last_checked_date: string | null;
}

interface AdminNgo {
  id: string;
  org_name: string;
  is_demo_synthetic: boolean;
  city: string | null;
  state_name: string | null;
  assistance_type: string;
  verification_status: DataBadgeVariant;
  last_confirmed_at: string | null;
}

export function AdminAssistancePage() {
  const [tab, setTab] = useState<'schemes' | 'ngos'>('schemes');
  const [schemes, setSchemes] = useState<AdminScheme[]>([]);
  const [ngos, setNgos] = useState<AdminNgo[]>([]);
  const [ngoModalOpen, setNgoModalOpen] = useState(false);

  const [orgName, setOrgName] = useState('');
  const [assistanceType, setAssistanceType] = useState<'financial_aid' | 'diagnostics_support'>('financial_aid');
  const [conditions, setConditions] = useState('');

  const loadData = useCallback(async () => {
    const [sRes, nRes] = await Promise.all([
      apiFetch<{ schemes: AdminScheme[] }>('/api/admin/schemes'),
      apiFetch<{ ngos: AdminNgo[] }>('/api/admin/ngos'),
    ]);
    setSchemes(sRes.schemes);
    setNgos(nRes.ngos);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateSchemeStatus = async (id: string, verification_status: string) => {
    await apiFetch(`/api/admin/schemes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status }),
    });
    await loadData();
  };

  const updateNgoStatus = async (id: string, verification_status: string) => {
    await apiFetch(`/api/admin/ngos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status }),
    });
    await loadData();
  };

  const handleCreateNgo = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/ngos', {
      method: 'POST',
      body: JSON.stringify({
        org_name: orgName,
        assistance_type: assistanceType,
        conditions_supported: conditions || null,
        is_demo_synthetic: true,
        verification_status: 'pending',
      }),
    });
    setNgoModalOpen(false);
    setOrgName('');
    setConditions('');
    await loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Schemes & NGO Verification</h1>
          <p className="text-sm text-slate-600">
            Verify government scheme details and moderate NGO treatment support listings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNgoModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" /> Add NGO Listing
        </button>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('schemes')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'schemes' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          Government Schemes ({schemes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('ngos')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'ngos' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          NGO Verification Queue ({ngos.length})
        </button>
      </div>

      {tab === 'schemes' ? (
        <div className="space-y-3">
          {schemes.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{s.name}</span>
                  <DataBadge variant={s.verification_status} />
                </div>
                <p className="text-xs text-slate-500">
                  {s.jurisdiction} {s.state_name ? `(${s.state_name})` : ''} • Last checked:{' '}
                  {s.last_checked_date ? String(s.last_checked_date).slice(0, 10) : '—'}
                </p>
              </div>

              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void updateSchemeStatus(s.id, 'verified')}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => void updateSchemeStatus(s.id, 'needs_refresh')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
                >
                  Needs Refresh
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {ngos.map((n) => (
            <div
              key={n.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{n.org_name}</span>
                  {n.is_demo_synthetic && <DataBadge variant="demo" />}
                  <DataBadge variant={n.verification_status} />
                </div>
                <p className="text-xs text-slate-500">
                  {n.assistance_type} • {n.city}, {n.state_name} • Confirmed:{' '}
                  {n.last_confirmed_at ? new Date(n.last_confirmed_at).toLocaleDateString() : 'Never'}
                </p>
              </div>

              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void updateNgoStatus(n.id, 'verified')}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => void updateNgoStatus(n.id, 'needs_refresh')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
                >
                  Needs Refresh
                </button>
                <button
                  type="button"
                  onClick={() => void updateNgoStatus(n.id, 'rejected')}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {ngoModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Add NGO Listing</h2>
              <button type="button" onClick={() => setNgoModalOpen(false)} className="text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateNgo(e)} className="space-y-3">
              <input
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Organization Name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={assistanceType}
                onChange={(e) =>
                  setAssistanceType(e.target.value as 'financial_aid' | 'diagnostics_support')
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="financial_aid">Financial Aid</option>
                <option value="diagnostics_support">Diagnostics Support</option>
              </select>
              <input
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="Conditions Supported"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Save to NGO Queue
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
