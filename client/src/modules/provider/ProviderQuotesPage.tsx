import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface ProviderQuotation {
  id: string;
  patient_name: string;
  service_name: string | null;
  custom_service_label: string | null;
  preferred_ward: string;
  notes: string | null;
  status: 'requested' | 'quoted' | 'declined' | 'expired';
  quoted_min_inr: string | null;
  quoted_max_inr: string | null;
  inclusions_note: string | null;
  exclusions_note: string | null;
  valid_until: string | null;
  created_at: string;
}

const STATUS_MAP: Record<string, DataBadgeVariant> = {
  requested: 'pending',
  quoted: 'approved',
  declined: 'rejected',
  expired: 'outdated',
};

export function ProviderQuotesPage() {
  const [quotations, setQuotations] = useState<ProviderQuotation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [minInr, setMinInr] = useState('');
  const [maxInr, setMaxInr] = useState('');
  const [inclusions, setInclusions] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [banner, setBanner] = useState<string | null>(null);

  const loadQuotes = useCallback(async () => {
    const res = await apiFetch<{ quotations: ProviderQuotation[] }>('/api/provider/quotations');
    setQuotations(res.quotations);
  }, []);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  const handleRespond = async (id: string, status: 'quoted' | 'declined') => {
    await apiFetch(`/api/provider/quotations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(
        status === 'quoted'
          ? {
              status: 'quoted',
              quoted_min_inr: Number(minInr),
              quoted_max_inr: Number(maxInr),
              inclusions_note: inclusions || null,
              exclusions_note: exclusions || null,
              valid_until: validUntil || null,
            }
          : { status: 'declined' }
      ),
    });
    setActiveId(null);
    setMinInr('');
    setMaxInr('');
    setInclusions('');
    setExclusions('');
    setValidUntil('');
    setBanner(`Quotation ${status === 'quoted' ? 'sent to patient' : 'declined'}.`);
    await loadQuotes();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Incoming Quotation Requests</h1>
        <p className="text-sm text-slate-600 mt-1">
          Respond to patient quote requests with transparent INR ranges, inclusions, and validity
          dates.
        </p>
      </div>

      {banner && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-900">
          {banner}
        </div>
      )}

      {quotations.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No patient quotation requests for your facility yet.
        </div>
      )}

      <div className="space-y-3">
        {quotations.map((q) => (
          <div
            key={q.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    {q.service_name || q.custom_service_label || 'General Procedure Quote'}
                  </span>
                  <DataBadge variant={STATUS_MAP[q.status] ?? 'pending'} />
                </div>
                <p className="text-xs text-slate-600">
                  Patient: <strong>{q.patient_name}</strong> • Ward: {q.preferred_ward}
                  {q.notes ? ` • Notes: ${q.notes}` : ''}
                </p>
                {q.status === 'quoted' && (
                  <p className="text-xs font-bold text-teal-700">
                    Quoted: ₹{Number(q.quoted_min_inr ?? 0).toLocaleString('en-IN')} – ₹
                    {Number(q.quoted_max_inr ?? 0).toLocaleString('en-IN')}
                  </p>
                )}
              </div>

              {q.status === 'requested' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveId(activeId === q.id ? null : q.id)}
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Send Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRespond(q.id, 'declined')}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>

            {activeId === q.id && (
              <div className="border-t border-slate-100 pt-3 grid sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="number"
                  required
                  value={minInr}
                  onChange={(e) => setMinInr(e.target.value)}
                  placeholder="Min ₹"
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  type="number"
                  required
                  value={maxInr}
                  onChange={(e) => setMaxInr(e.target.value)}
                  placeholder="Max ₹"
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  value={inclusions}
                  onChange={(e) => setInclusions(e.target.value)}
                  placeholder="Inclusions (e.g. OT, surgeon, 2-day semi-private)"
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 sm:col-span-2"
                />
                <input
                  value={exclusions}
                  onChange={(e) => setExclusions(e.target.value)}
                  placeholder="Exclusions (e.g. imported stent, ICU)"
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <button
                  type="button"
                  disabled={!minInr || !maxInr}
                  onClick={() => void handleRespond(q.id, 'quoted')}
                  className="sm:col-span-2 rounded-lg bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  Submit Quotation
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
