import { Globe2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

interface AdminCase {
  id: string;
  case_code: string;
  full_name: string;
  country_of_residence: string;
  specialty: string;
  status: string;
  selected_facility_name: string | null;
  created_at: string;
}

interface Analytics {
  total_enquiries: number;
  active_cases: number;
  hospital_selected_count: number;
  total_hospital_charges_inr: string | number;
  total_sehatroute_fees_inr: string | number;
  total_third_party_inr: string | number;
}

const STATUSES = [
  'enquiry_received',
  'documents_submitted',
  'medical_review_requested',
  'awaiting_hospital_response',
  'proposals_received',
  'hospital_selected',
  'treatment_confirmed',
  'visa_in_progress',
  'travel_in_progress',
  'arrived_in_india',
  'treatment_ongoing',
  'recovery_coordination',
  'discharged',
  'fit_to_travel_pending',
  'return_arranged',
  'post_treatment_followup',
];

export function GlobalAdminPage() {
  const [cases, setCases] = useState<AdminCase[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [travelTitle, setTravelTitle] = useState('');
  const [travelCategory, setTravelCategory] = useState('flight');
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');

  const load = () => {
    apiFetch<{ cases: AdminCase[]; analytics: Analytics }>('/api/global/admin/cases')
      .then((res) => {
        setCases(res.cases);
        setAnalytics(res.analytics);
        if (res.cases[0] && !selectedCaseId) setSelectedCaseId(res.cases[0].id);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (caseId: string, status: string) => {
    await apiFetch(`/api/global/admin/cases/${caseId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  };

  const addTravelItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !travelTitle.trim()) return;
    await apiFetch(`/api/global/admin/cases/${selectedCaseId}/travel`, {
      method: 'POST',
      body: JSON.stringify({ category: travelCategory, title: travelTitle.trim(), status: 'pending' }),
    });
    setTravelTitle('');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <Globe2 className="w-6 h-6 text-admin-lime" />
        <div>
          <h1 className="text-2xl font-bold text-admin-textPrimary">SehatRoute Global Operations</h1>
          <p className="text-xs text-admin-textSecondary">
            Live international leads, case progression, travel coordination, and separated financial ledger.
          </p>
        </div>
      </div>

      {analytics && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="rounded-2xl border border-admin-border bg-admin-card p-4">
            <p className="text-admin-textSecondary">Total Enquiries</p>
            <p className="text-2xl font-bold text-admin-textPrimary mt-1">{analytics.total_enquiries}</p>
          </div>
          <div className="rounded-2xl border border-admin-border bg-admin-card p-4">
            <p className="text-admin-textSecondary">Active Cases</p>
            <p className="text-2xl font-bold text-admin-lime mt-1">{analytics.active_cases}</p>
          </div>
          <div className="rounded-2xl border border-admin-border bg-admin-card p-4">
            <p className="text-admin-textSecondary">Hospital Medical Charges</p>
            <p className="text-xl font-bold text-admin-textPrimary mt-1">
              ₹{Number(analytics.total_hospital_charges_inr || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl border border-admin-border bg-admin-card p-4">
            <p className="text-admin-textSecondary">SehatRoute Concierge Fees</p>
            <p className="text-xl font-bold text-admin-lime mt-1">
              ₹{Number(analytics.total_sehatroute_fees_inr || 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-admin-border bg-admin-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-admin-textPrimary">International Cases</h2>
        {cases.length === 0 ? (
          <p className="text-xs text-admin-textSecondary">No international enquiries submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {cases.map((c) => (
              <div key={c.id} className="rounded-xl border border-admin-border bg-admin-bg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-admin-lime">{c.case_code} — {c.full_name}</p>
                  <p className="text-admin-textSecondary">
                    {c.country_of_residence} • {c.specialty} {c.selected_facility_name ? `• ${c.selected_facility_name}` : ''}
                  </p>
                </div>
                <select
                  value={c.status}
                  onChange={(e) => void updateStatus(c.id, e.target.value)}
                  className="rounded-lg border border-admin-border bg-admin-card px-3 py-1.5 text-admin-textPrimary"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {cases.length > 0 && (
        <form onSubmit={(e) => void addTravelItem(e)} className="rounded-2xl border border-admin-border bg-admin-card p-5 flex flex-wrap gap-3 items-center text-xs">
          <select
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            className="rounded-lg border border-admin-border bg-admin-bg px-3 py-2 text-admin-textPrimary"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>{c.case_code}</option>
            ))}
          </select>
          <select
            value={travelCategory}
            onChange={(e) => setTravelCategory(e.target.value)}
            className="rounded-lg border border-admin-border bg-admin-bg px-3 py-2 text-admin-textPrimary"
          >
            <option value="flight">Flight</option>
            <option value="airport_pickup">Airport Pickup</option>
            <option value="accommodation">Accommodation</option>
            <option value="recovery">Recovery</option>
          </select>
          <input
            value={travelTitle}
            onChange={(e) => setTravelTitle(e.target.value)}
            placeholder="Travel/Hotel/Pickup description..."
            className="flex-1 min-w-[200px] rounded-lg border border-admin-border bg-admin-bg px-3 py-2 text-admin-textPrimary"
          />
          <button type="submit" className="rounded-full bg-admin-lime px-4 py-2 font-semibold text-admin-bg">
            Add Travel Item
          </button>
        </form>
      )}
    </div>
  );
}
