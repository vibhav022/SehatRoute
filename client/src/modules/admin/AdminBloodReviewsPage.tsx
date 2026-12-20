import { Building2, Droplets, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface AdminReview {
  id: string;
  facility_name: string | null;
  doctor_name: string | null;
  patient_name: string;
  overall_rating: number;
  comment: string;
  verified_visit: boolean;
  moderation_status: DataBadgeVariant;
  created_at: string;
}

interface AdminBloodBank {
  id: string;
  name: string;
  is_demo_synthetic: boolean;
  city: string;
  verification_status: DataBadgeVariant;
  last_updated_at: string | null;
}

interface CitySummary {
  city: string;
  state: string;
  city_tier: string;
  verified_count: number;
  pending_count: number;
  needs_refresh_count: number;
  total_count: number;
}

export function AdminBloodReviewsPage() {
  const [tab, setTab] = useState<'reviews' | 'blood' | 'cities'>('reviews');
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [bloodBanks, setBloodBanks] = useState<AdminBloodBank[]>([]);
  const [cities, setCities] = useState<CitySummary[]>([]);

  const loadData = useCallback(async () => {
    const [rRes, bRes, cRes] = await Promise.all([
      apiFetch<{ reviews: AdminReview[] }>('/api/admin/reviews'),
      apiFetch<{ bloodBanks: AdminBloodBank[] }>('/api/admin/blood-banks'),
      apiFetch<{ cities: CitySummary[] }>('/api/admin/cities'),
    ]);
    setReviews(rRes.reviews);
    setBloodBanks(bRes.bloodBanks);
    setCities(cRes.cities);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Reviews, Blood Banks & City Expansion
        </h1>
        <p className="text-sm text-slate-600">
          Moderate verified-visit reviews, confirm blood bank freshness, and track multi-city
          onboarding.
        </p>
      </div>

      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 gap-1">
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'reviews' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" /> Review Moderation ({reviews.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('blood')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'blood' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          <Droplets className="w-3.5 h-3.5" /> Blood Bank Freshness ({bloodBanks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('cities')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === 'cities' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" /> City Expansion ({cities.length})
        </button>
      </div>

      {tab === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    {r.facility_name ?? 'Facility'}
                  </span>
                  <DataBadge variant={r.moderation_status} />
                  {r.verified_visit && <DataBadge variant="verified" customLabel="Verified Visit" />}
                </div>
                <p className="text-slate-600">
                  Patient: {r.patient_name} • Overall: {r.overall_rating}/5
                </p>
                {r.comment && <p className="text-slate-800">{r.comment}</p>}
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/reviews/${r.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ moderation_status: 'approved' }),
                    });
                    await loadData();
                  }}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/reviews/${r.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ moderation_status: 'rejected' }),
                    });
                    await loadData();
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-800"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'blood' && (
        <div className="space-y-3">
          {bloodBanks.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{b.name}</span>
                  {b.is_demo_synthetic && <DataBadge variant="demo" />}
                  <DataBadge variant={b.verification_status} />
                </div>
                <p className="text-slate-500">
                  {b.city} • Last Updated:{' '}
                  {b.last_updated_at ? new Date(b.last_updated_at).toLocaleDateString() : 'Never'}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/blood-banks/${b.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ verification_status: 'verified' }),
                    });
                    await loadData();
                  }}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/blood-banks/${b.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ verification_status: 'needs_refresh' }),
                    });
                    await loadData();
                  }}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-900"
                >
                  Needs Refresh
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'cities' && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-4">
            {cities.map((c) => (
              <div
                key={`${c.city}-${c.state}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-base text-slate-900">
                    {c.city}, {c.state} (Tier {c.city_tier})
                  </span>
                  <DataBadge variant={c.verified_count > 0 ? 'verified' : 'pending'} customLabel={c.verified_count > 0 ? 'Active Pilot' : 'Staged Draft'} />
                </div>
                <p className="text-slate-600">
                  Verified: <strong>{c.verified_count}</strong> • Pending:{' '}
                  <strong>{c.pending_count}</strong> • Needs Refresh:{' '}
                  <strong>{c.needs_refresh_count}</strong>
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            New cities remain in <code>pending</code> draft status until Admin verifies facilities
            and price observations in Facility & Doctor Queue.
          </p>
        </div>
      )}
    </div>
  );
}
