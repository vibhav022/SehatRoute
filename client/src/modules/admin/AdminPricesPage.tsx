import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { PriceTruthBadge, type EvidenceLevel } from '../../components/shared/PriceTruthBadge';
import { apiFetch } from '../../lib/api';

interface PriceRow {
  id: string;
  facility_id: string | null;
  facility_name: string | null;
  facility_is_demo: boolean | null;
  service_id: string;
  service_name: string;
  cghs_code: string | null;
  category: string;
  min_inr: string;
  expected_inr: string;
  max_inr: string;
  ward_scope: string;
  applicability_scope: string;
  evidence_level: EvidenceLevel;
  status: 'approved' | 'pending' | 'outdated' | 'rejected';
  source_type: string;
  source_label: string;
  checked_date: string;
  notes: string | null;
}

interface SourceOption {
  id: string;
  source_type: string;
  source_label: string;
}

interface ServiceOption {
  id: string;
  standard_name: string;
  cghs_code: string | null;
}

interface FacilityOption {
  id: string;
  name: string;
}

const STATUS_BADGE: Record<string, DataBadgeVariant> = {
  approved: 'approved',
  pending: 'pending',
  outdated: 'outdated',
  rejected: 'rejected',
};

export function AdminPricesPage() {
  const [tab, setTab] = useState<'facility' | 'cghs'>('facility');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [sources, setSources] = useState<SourceOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  // Add price form
  const [serviceId, setServiceId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [minInr, setMinInr] = useState('');
  const [expectedInr, setExpectedInr] = useState('');
  const [maxInr, setMaxInr] = useState('');
  const [scope, setScope] = useState('Tier Y Indore • Semi-Private');
  const [evidence, setEvidence] = useState<EvidenceLevel>('medium');

  const loadData = useCallback(async () => {
    const [pRes, srcRes, srvRes, facRes] = await Promise.all([
      apiFetch<{ prices: PriceRow[] }>('/api/admin/prices'),
      apiFetch<{ sources: SourceOption[] }>('/api/admin/sources'),
      apiFetch<{ services: ServiceOption[] }>('/api/admin/services'),
      apiFetch<{ facilities: FacilityOption[] }>('/api/admin/facilities'),
    ]);
    setPrices(pRes.prices);
    setSources(srcRes.sources);
    setServices(srvRes.services);
    setFacilities(facRes.facilities);
    if (!sourceId && srcRes.sources[0]) setSourceId(srcRes.sources[0].id);
    if (!serviceId && srvRes.services[0]) setServiceId(srvRes.services[0].id);
  }, [serviceId, sourceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const moderatePrice = async (id: string, status: PriceRow['status']) => {
    await apiFetch(`/api/admin/prices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const handleCreatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/prices', {
      method: 'POST',
      body: JSON.stringify({
        facility_id: facilityId || null,
        service_id: serviceId,
        price_source_id: sourceId,
        min_inr: Number(minInr),
        expected_inr: Number(expectedInr),
        max_inr: Number(maxInr),
        applicability_scope: scope,
        evidence_level: evidence,
        status: 'approved',
      }),
    });
    setModalOpen(false);
    setMinInr('');
    setExpectedInr('');
    setMaxInr('');
    await loadData();
  };

  const facilityPrices = prices.filter(
    (p) => p.facility_id !== null && (statusFilter === 'all' || p.status === statusFilter)
  );
  const cghsPrices = prices.filter((p) => p.facility_id === null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Price Evidence & CGHS Catalogue</h1>
          <p className="text-sm text-slate-600">
            Moderate facility price submissions and inspect verified CGHS Oct 2025 base rates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" />
          Add Price Observation
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('facility')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'facility' ? 'bg-teal-600 text-white' : 'text-slate-600'
            }`}
          >
            Facility Observations ({prices.filter((p) => p.facility_id !== null).length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cghs')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'cghs' ? 'bg-teal-600 text-white' : 'text-slate-600'
            }`}
          >
            CGHS Oct 2025 Benchmarks ({cghsPrices.length})
          </button>
        </div>

        {tab === 'facility' && (
          <div className="flex flex-wrap gap-1.5">
            {['all', 'pending', 'outdated', 'approved', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${
                  statusFilter === st
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'facility' ? (
        <div className="space-y-3">
          {facilityPrices.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{p.service_name}</span>
                    <span className="text-sm font-bold text-teal-700">
                      ₹{Number(p.min_inr).toLocaleString('en-IN')} – ₹
                      {Number(p.max_inr).toLocaleString('en-IN')} (Exp: ₹
                      {Number(p.expected_inr).toLocaleString('en-IN')})
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Facility: <strong>{p.facility_name}</strong> • Ward: {p.ward_scope}
                    {p.notes ? ` • ${p.notes}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void moderatePrice(p.id, 'approved')}
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void moderatePrice(p.id, 'outdated')}
                    className="rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-900 hover:bg-orange-100"
                  >
                    Mark Outdated
                  </button>
                  <button
                    type="button"
                    onClick={() => void moderatePrice(p.id, 'rejected')}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                  >
                    Reject
                  </button>
                </div>
              </div>

              <PriceTruthBadge
                source={p.source_label}
                scope={p.applicability_scope}
                lastChecked={String(p.checked_date).slice(0, 10)}
                evidenceLevel={p.evidence_level}
                statusVariant={STATUS_BADGE[p.status]}
                isDemo={Boolean(p.facility_is_demo || p.source_type === 'demo_synthetic')}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">CGHS Code</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">CGHS Base (INR)</th>
                <th className="px-4 py-3">Badge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cghsPrices.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-slate-700">
                    {p.cghs_code || <span className="text-slate-400">null</span>}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.service_name}</td>
                  <td className="px-4 py-3 capitalize text-slate-600">{p.category}</td>
                  <td className="px-4 py-3 font-bold text-teal-700">
                    ₹{Number(p.expected_inr).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3">
                    <DataBadge variant="cghs" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Add Price Observation</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreatePrice(e)} className="space-y-3 text-xs">
              <select
                required
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.standard_name}
                  </option>
                ))}
              </select>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Benchmark (No Facility)</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.source_label} ({src.source_type})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  value={minInr}
                  onChange={(e) => setMinInr(e.target.value)}
                  placeholder="Min ₹"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  value={expectedInr}
                  onChange={(e) => setExpectedInr(e.target.value)}
                  placeholder="Exp ₹"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  value={maxInr}
                  onChange={(e) => setMaxInr(e.target.value)}
                  placeholder="Max ₹"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <input
                required
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder="Applicability Scope"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={evidence}
                onChange={(e) => setEvidence(e.target.value as EvidenceLevel)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="high">Evidence: High</option>
                <option value="medium">Evidence: Medium</option>
                <option value="low">Evidence: Low</option>
              </select>
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Save Price Observation
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
