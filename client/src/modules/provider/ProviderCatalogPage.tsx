import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface CatalogItem {
  service_id: string;
  standard_name: string;
  category: string;
  specialty: string;
  price_id: string | null;
  min_inr: string | null;
  expected_inr: string | null;
  max_inr: string | null;
  price_status: DataBadgeVariant | null;
  ward_scope: string | null;
}

export function ProviderCatalogPage() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selectedService, setSelectedService] = useState<CatalogItem | null>(null);
  const [minInr, setMinInr] = useState('');
  const [expectedInr, setExpectedInr] = useState('');
  const [maxInr, setMaxInr] = useState('');
  const [scope, setScope] = useState('Tier Y Indore • Semi-Private');
  const [notes, setNotes] = useState('');
  const [banner, setBanner] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    const res = await apiFetch<{ catalog: CatalogItem[] }>('/api/provider/catalog');
    setCatalog(res.catalog);
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const handleSubmitPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;

    await apiFetch('/api/provider/prices', {
      method: 'POST',
      body: JSON.stringify({
        service_id: selectedService.service_id,
        min_inr: Number(minInr),
        expected_inr: Number(expectedInr),
        max_inr: Number(maxInr),
        ward_scope: 'semi_private',
        applicability_scope: scope,
        notes: notes || undefined,
      }),
    });

    setBanner(
      `Submitted price for "${selectedService.standard_name}" — status is now Pending Admin Approval.`
    );
    setSelectedService(null);
    setMinInr('');
    setExpectedInr('');
    setMaxInr('');
    setNotes('');
    await loadCatalog();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Services & Pricing Catalog</h1>
        <p className="text-sm text-slate-600 mt-1">
          Submit transparent INR price ranges for your facility services. All submissions enter the
          Admin approval queue.
        </p>
      </div>

      {banner && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
          {banner}
        </div>
      )}

      <div className="space-y-3">
        {catalog.map((item) => (
          <div
            key={item.service_id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">{item.standard_name}</span>
                {item.price_status ? (
                  <DataBadge
                    variant={item.price_status}
                    customLabel={
                      item.price_status === 'pending' ? 'Pending Admin Approval' : undefined
                    }
                  />
                ) : (
                  <DataBadge variant="unavailable" />
                )}
              </div>
              <p className="text-xs text-slate-500 capitalize">
                {item.category} • {item.specialty}
              </p>
              {item.price_id && (
                <p className="text-xs font-semibold text-teal-700">
                  ₹{Number(item.min_inr).toLocaleString('en-IN')} – ₹
                  {Number(item.max_inr).toLocaleString('en-IN')} (Expected ₹
                  {Number(item.expected_inr).toLocaleString('en-IN')})
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedService(item)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {item.price_id ? 'Update Price' : 'Submit Price'}
            </button>
          </div>
        ))}
      </div>

      {selectedService && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Submit Price: {selectedService.standard_name}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitPrice(e)} className="space-y-3">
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
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Inclusions / Notes (optional)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Submit to Admin Queue
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
