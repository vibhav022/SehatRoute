import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe2,
  Loader2,
  Plane,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';

interface GlobalCase {
  id: string;
  case_code: string;
  full_name: string;
  email: string;
  country_of_residence: string;
  nationality: string;
  specialty: string;
  procedure_name: string | null;
  medical_summary: string;
  preferred_city: string | null;
  budget_amount: number | null;
  budget_currency: string;
  home_country_estimate_amount: number | null;
  home_country_estimate_currency: string | null;
  home_country_estimate_source: string | null;
  status: string;
  selected_facility_id: string | null;
  selected_facility_name: string | null;
  selected_facility_city: string | null;
  created_at: string;
}

interface Quotation {
  id: string;
  facility_id: string;
  facility_name: string;
  facility_city: string;
  accreditation: string;
  partnership_status: string;
  specialist_name: string | null;
  procedure_name: string;
  treatment_plan: string | null;
  hospital_charges_inr: string | number;
  diagnostics_inr: string | number;
  medications_inr: string | number;
  consumables_inr: string | number;
  taxes_inr: string | number;
  sehatroute_fee_inr: string | number;
  flights_estimate_inr: string | number;
  accommodation_estimate_inr: string | number;
  transfers_estimate_inr: string | number;
  other_expenses_inr: string | number;
  room_category: string | null;
  stay_days: number | null;
  validity_date: string | null;
  confirmation_status: string;
}

interface TravelItem {
  id: string;
  category: string;
  title: string;
  provider_or_vendor: string | null;
  booking_reference: string | null;
  status: string;
  scheduled_at: string | null;
  amount_inr: string | number | null;
  notes: string | null;
}

interface VisaRecord {
  id: string;
  nationality: string;
  visa_type: string;
  govt_application_ref: string | null;
  hospital_invitation_status: string;
  checklist_json: Array<{ id: string; label: string; done: boolean }>;
  status: string;
}

interface CaseDetail {
  case: GlobalCase;
  timeline: Array<{ id: string; status: string; note: string | null; created_at: string }>;
  quotations: Quotation[];
  travelItems: TravelItem[];
  visa: VisaRecord | null;
  sharedDocuments: Array<{
    id: string;
    document_id: string;
    original_filename: string;
    doc_type: string;
    facility_name: string | null;
    authorized_by_patient: boolean;
    revoked_at: string | null;
  }>;
  messages: Array<{ id: string; sender_role: string; message: string; created_at: string }>;
}

interface FxRates {
  connected: boolean;
  rates: Record<string, number>;
  source: string;
  fetchedAt: string | null;
  error?: string;
}

function formatInr(n: number) {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export function GlobalPatientPage() {
  const { user, isAuthenticated } = useAuth();
  const [tab, setTab] = useState<'cases' | 'enquiry' | 'quotes' | 'travel' | 'docs'>('cases');
  const [cases, setCases] = useState<GlobalCase[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [fx, setFx] = useState<FxRates | null>(null);
  const [currency, setCurrency] = useState<'INR' | 'USD' | 'GBP' | 'EUR' | 'AED'>('USD');
  const [myDocs, setMyDocs] = useState<Array<{ id: string; original_filename: string; doc_type: string }>>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msgInput, setMsgInput] = useState('');
  const [visaRefInput, setVisaRefInput] = useState('');

  // Enquiry Form State
  const [form, setForm] = useState({
    fullName: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
    countryOfResidence: '',
    nationality: '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    specialty: '',
    procedureName: '',
    medicalSummary: '',
    previousDiagnosis: '',
    preferredCity: '',
    timeline: 'Within 1 month',
    budgetAmount: '',
    budgetCurrency: 'USD',
    accompanyingPersons: 1,
    accommodationPreference: 'Serviced Apartment near Hospital',
    homeCountryEstimateAmount: '',
    homeCountryEstimateCurrency: 'USD',
    homeCountryEstimateSource: '',
    consentGranted: false,
  });
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [fxRes, casesRes, docsRes] = await Promise.allSettled([
        apiFetch<FxRates>('/api/global/fx-rates'),
        isAuthenticated
          ? apiFetch<{ cases: GlobalCase[] }>('/api/global/cases/mine')
          : Promise.resolve({ cases: [] }),
        isAuthenticated
          ? apiFetch<{ documents: Array<{ id: string; original_filename: string; doc_type: string; is_demo_sample: boolean }> }>('/api/documents')
          : Promise.resolve({ documents: [] }),
      ]);

      if (fxRes.status === 'fulfilled') setFx(fxRes.value);
      if (casesRes.status === 'fulfilled') {
        setCases(casesRes.value.cases);
        if (casesRes.value.cases.length > 0 && !activeId) {
          setActiveId(casesRes.value.cases[0].id);
        } else if (casesRes.value.cases.length === 0) {
          setTab('enquiry');
        }
      }
      if (docsRes.status === 'fulfilled') {
        setMyDocs(docsRes.value.documents.filter((d) => !d.is_demo_sample));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!activeId || !isAuthenticated) return;
    apiFetch<CaseDetail>(`/api/global/cases/${activeId}`)
      .then((res) => {
        setDetail(res);
        setVisaRefInput(res.visa?.govt_application_ref ?? '');
      })
      .catch(() => setDetail(null));
  }, [activeId, isAuthenticated]);

  const convertFromInr = (inr: number): string => {
    if (currency === 'INR') return formatInr(inr);
    if (!fx?.connected || !fx.rates[currency]) {
      return `${formatInr(inr)} (FX unavailable)`;
    }
    const converted = inr * fx.rates[currency];
    return `${currency} ${converted.toLocaleString('en-US', { maximumFractionDigits: 0 })} (${formatInr(inr)})`;
  };

  const handleCreateEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingEnquiry) return;
    setError(null);
    setSubmittingEnquiry(true);

    try {
      const res = await apiFetch<{ case: GlobalCase }>('/api/global/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          budgetAmount: form.budgetAmount ? Number(form.budgetAmount) : undefined,
          homeCountryEstimateAmount: form.homeCountryEstimateAmount
            ? Number(form.homeCountryEstimateAmount)
            : undefined,
          accompanyingPersons: Number(form.accompanyingPersons || 0),
        }),
      });
      setCases((prev) => [res.case, ...prev]);
      setActiveId(res.case.id);
      setTab('cases');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit enquiry.');
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !msgInput.trim()) return;
    try {
      const res = await apiFetch<{ message: { id: string; sender_role: string; message: string; created_at: string } }>(
        `/api/global/cases/${activeId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ message: msgInput.trim() }),
        }
      );
      setDetail((prev) =>
        prev ? { ...prev, messages: [...prev.messages, res.message] } : prev
      );
      setMsgInput('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send message.');
    }
  };

  const handleSelectQuotation = async (quotationId: string) => {
    if (!activeId) return;
    await apiFetch(`/api/global/cases/${activeId}/select-quotation`, {
      method: 'POST',
      body: JSON.stringify({ quotationId }),
    });
    const refreshed = await apiFetch<CaseDetail>(`/api/global/cases/${activeId}`);
    setDetail(refreshed);
  };

  const handleToggleChecklist = async (itemId: string) => {
    if (!activeId || !detail?.visa) return;
    const nextList = detail.visa.checklist_json.map((it) =>
      it.id === itemId ? { ...it, done: !it.done } : it
    );
    const res = await apiFetch<{ visa: VisaRecord }>(`/api/global/cases/${activeId}/visa`, {
      method: 'PATCH',
      body: JSON.stringify({ checklist: nextList, govtApplicationRef: visaRefInput || undefined }),
    });
    setDetail((prev) => (prev ? { ...prev, visa: res.visa } : prev));
  };

  const handleShareDoc = async (documentId: string) => {
    if (!activeId || !detail?.case.selected_facility_id) return;
    await apiFetch(`/api/global/cases/${activeId}/documents/authorize`, {
      method: 'POST',
      body: JSON.stringify({
        documentId,
        facilityId: detail.case.selected_facility_id,
      }),
    });
    const refreshed = await apiFetch<CaseDetail>(`/api/global/cases/${activeId}`);
    setDetail(refreshed);
  };

  const handleRevokeDoc = async (shareId: string) => {
    if (!activeId) return;
    await apiFetch(`/api/global/cases/${activeId}/documents/${shareId}/revoke`, {
      method: 'POST',
    });
    const refreshed = await apiFetch<CaseDetail>(`/api/global/cases/${activeId}`);
    setDetail(refreshed);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6ff2cd]/30 bg-[#052623] px-3 py-1 text-[11px] font-semibold text-[#6ff2cd] mb-2">
            <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
            SEHATROUTE GLOBAL • MEDICAL CONCIERGE
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            International Treatment &amp; Concierge Portal
          </h1>
          <p className="text-sm text-[#9dbbb6] mt-1">
            Verified hospital proposals, transparent fee separation, Medical e-Visa checklist, and coordinated travel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as typeof currency)}
            aria-label="Display currency"
            className="rounded-full border border-[#6ff2cd]/30 bg-[#052623] px-3.5 py-2 text-xs font-semibold text-[#6ff2cd] focus:outline-none"
          >
            <option value="USD">USD</option>
            <option value="GBP">GBP</option>
            <option value="EUR">EUR</option>
            <option value="AED">AED</option>
            <option value="INR">INR</option>
          </select>
          <button
            type="button"
            onClick={() => setTab('enquiry')}
            className="rounded-full bg-[#6ff2cd] px-4 py-2 text-xs font-semibold text-[#022a28] hover:brightness-95"
          >
            + New Enquiry
          </button>
        </div>
      </div>

      {/* Live FX Source Banner */}
      <div className="rounded-2xl border border-[#6ff2cd]/20 bg-[#052623]/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[#cde7e3]">
          {fx?.connected
            ? `Live FX Source: ${fx.source} • 1 INR = ${fx.rates[currency] ?? 1} ${currency}`
            : fx?.error || 'Checking live exchange rate feed...'}
        </span>
        <Link to="/global" className="text-[#6ff2cd] font-semibold hover:underline">
          View Public Global Directory →
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-500/40 bg-red-950/50 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'cases', label: `My Cases (${cases.length})` },
          { id: 'enquiry', label: 'New Enquiry' },
          { id: 'quotes', label: 'Quotations & Cost Comparison' },
          { id: 'travel', label: 'Travel, Hotel & Medical Visa' },
          { id: 'docs', label: 'Hospital Document Sharing' },
        ].map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setTab(tItem.id as typeof tab)}
            className={`rounded-full px-4 py-2 text-xs font-semibold border transition-colors ${
              tab === tItem.id
                ? 'bg-[#6ff2cd] border-[#6ff2cd] text-[#022a28]'
                : 'border-[#6ff2cd]/25 bg-[#052623] text-[#cde7e3] hover:border-[#6ff2cd]'
            }`}
          >
            {tItem.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-[#9dbbb6]">
          <Loader2 className="w-4 h-4 animate-spin text-[#6ff2cd]" />
          <span>Loading your international cases...</span>
        </div>
      )}

      {/* TAB 1: CASES & TIMELINE */}
      {tab === 'cases' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            {cases.length === 0 ? (
              <div className="rounded-2xl border border-[#6ff2cd]/20 bg-[#052623] p-6 text-center space-y-3">
                <p className="text-sm text-[#9dbbb6]">No international enquiries yet.</p>
                <button
                  type="button"
                  onClick={() => setTab('enquiry')}
                  className="rounded-full bg-[#6ff2cd] px-4 py-2 text-xs font-semibold text-[#022a28]"
                >
                  Submit Enquiry
                </button>
              </div>
            ) : (
              cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                    activeId === c.id
                      ? 'border-[#6ff2cd] bg-[#07332f]'
                      : 'border-[#6ff2cd]/20 bg-[#052623] hover:border-[#6ff2cd]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#6ff2cd]">{c.case_code}</span>
                    <span className="rounded-full bg-[#031f1d] px-2.5 py-0.5 text-[10px] uppercase text-[#cde7e3]">
                      {c.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white mt-1">{c.specialty}</p>
                  <p className="text-xs text-[#9dbbb6] mt-0.5">
                    {c.country_of_residence} → {c.preferred_city || 'India'}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 space-y-5">
            {detail ? (
              <>
                <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#6ff2cd]">{detail.case.case_code}</p>
                      <h2 className="text-xl font-bold text-white">
                        {detail.case.specialty} {detail.case.procedure_name ? `— ${detail.case.procedure_name}` : ''}
                      </h2>
                    </div>
                    <span className="rounded-full border border-[#6ff2cd]/30 bg-[#031f1d] px-3 py-1 text-xs font-semibold text-[#6ff2cd]">
                      {detail.case.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-[#cde7e3]">{detail.case.medical_summary}</p>
                  {detail.case.selected_facility_name && (
                    <div className="rounded-xl border border-[#6ff2cd]/25 bg-[#031f1d] p-3 text-xs text-[#e9fbf6]">
                      Selected Hospital: <strong className="text-[#6ff2cd]">{detail.case.selected_facility_name}</strong> ({detail.case.selected_facility_city})
                    </div>
                  )}
                </div>

                {/* Timeline */}
                <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-3">
                  <h3 className="text-sm font-bold text-white">Medical Case Timeline</h3>
                  <div className="space-y-2.5">
                    {detail.timeline.map((step) => (
                      <div key={step.id} className="flex items-start gap-3 text-xs">
                        <CheckCircle2 className="w-4 h-4 text-[#6ff2cd] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-white uppercase">{step.status.replace(/_/g, ' ')}</p>
                          {step.note && <p className="text-[#9dbbb6]">{step.note}</p>}
                          <p className="text-[10px] text-[#7aa8a0]">{new Date(step.created_at).toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Coordinator Messaging */}
                <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-4">
                  <h3 className="text-sm font-bold text-white">Concierge &amp; Coordinator Messages</h3>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {detail.messages.length === 0 ? (
                      <p className="text-xs text-[#7aa8a0]">No messages yet. Message your coordinator below.</p>
                    ) : (
                      detail.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-2xl px-3.5 py-2.5 text-xs max-w-[85%] ${
                            m.sender_role === 'patient'
                              ? 'ml-auto bg-[#6ff2cd] text-[#022a28] font-medium'
                              : 'bg-[#031f1d] border border-[#6ff2cd]/20 text-[#e9fbf6]'
                          }`}
                        >
                          <p className="text-[10px] opacity-75 uppercase mb-0.5">{m.sender_role}</p>
                          <p>{m.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={(e) => void handleSendMessage(e)} className="flex gap-2">
                    <input
                      type="text"
                      value={msgInput}
                      onChange={(e) => setMsgInput(e.target.value)}
                      placeholder="Write a message to your coordinator..."
                      className="flex-1 rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2 text-xs text-white focus:border-[#6ff2cd] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-[#6ff2cd] px-4 py-2 text-xs font-semibold text-[#022a28]"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-8 text-center text-sm text-[#9dbbb6]">
                Select a case or submit a new international enquiry.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: NEW ENQUIRY */}
      {tab === 'enquiry' && (
        <form
          onSubmit={(e) => void handleCreateEnquiry(e)}
          className="rounded-3xl border border-[#6ff2cd]/25 bg-[#052623] p-6 sm:p-8 space-y-5"
        >
          <h2 className="text-xl font-bold text-white">Submit International Treatment Enquiry</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <input
              required
              placeholder="Full Name *"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              required
              type="email"
              placeholder="Email *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              required
              placeholder="International Phone (with country code) *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              required
              placeholder="Country of Residence *"
              value={form.countryOfResidence}
              onChange={(e) => setForm({ ...form, countryOfResidence: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              required
              placeholder="Nationality *"
              value={form.nationality}
              onChange={(e) => setForm({ ...form, nationality: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              required
              placeholder="Required Specialty (e.g. Cardiology, Orthopaedics) *"
              value={form.specialty}
              onChange={(e) => setForm({ ...form, specialty: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              placeholder="Procedure (if known)"
              value={form.procedureName}
              onChange={(e) => setForm({ ...form, procedureName: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              placeholder="Preferred Indian City (e.g. Delhi, Mumbai, Indore)"
              value={form.preferredCity}
              onChange={(e) => setForm({ ...form, preferredCity: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              type="number"
              min={0}
              placeholder="Accompanying Persons"
              value={form.accompanyingPersons}
              onChange={(e) => setForm({ ...form, accompanyingPersons: Number(e.target.value) })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              type="number"
              placeholder="Home-Country Estimate (optional)"
              value={form.homeCountryEstimateAmount}
              onChange={(e) => setForm({ ...form, homeCountryEstimateAmount: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white"
            />
            <input
              placeholder="Home-Country Estimate Source (optional)"
              value={form.homeCountryEstimateSource}
              onChange={(e) => setForm({ ...form, homeCountryEstimateSource: e.target.value })}
              className="rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-white sm:col-span-2"
            />
          </div>

          <textarea
            required
            minLength={10}
            rows={3}
            placeholder="Describe your medical requirement and timeline *"
            value={form.medicalSummary}
            onChange={(e) => setForm({ ...form, medicalSummary: e.target.value })}
            className="w-full rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3.5 py-2.5 text-xs text-white"
          />

          <label className="flex items-start gap-2.5 rounded-xl border border-[#6ff2cd]/20 bg-[#031f1d] p-3.5 text-xs text-[#cde7e3] cursor-pointer">
            <input
              type="checkbox"
              checked={form.consentGranted}
              onChange={(e) => setForm({ ...form, consentGranted: e.target.checked })}
              className="mt-0.5 accent-[#6ff2cd]"
            />
            <span>
              I explicitly consent to SehatRoute Global storing this enquiry and sharing medical details only with hospitals I authorize, under DPDP privacy controls. Medical records are never shared with hotels or drivers.
            </span>
          </label>

          <button
            type="submit"
            disabled={submittingEnquiry || !form.consentGranted}
            className="rounded-full bg-[#6ff2cd] px-6 py-2.5 text-sm font-semibold text-[#022a28] hover:brightness-95 disabled:opacity-50"
          >
            {submittingEnquiry ? 'Submitting...' : 'Submit International Enquiry'}
          </button>
        </form>
      )}

      {/* TAB 3: QUOTATIONS & COST COMPARISON */}
      {tab === 'quotes' && (
        <div className="space-y-4">
          {!detail || detail.quotations.length === 0 ? (
            <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-8 text-center space-y-2">
              <Building2 className="w-8 h-8 text-[#6ff2cd] mx-auto" />
              <p className="text-base font-bold text-white">Request a verified quotation</p>
              <p className="text-xs text-[#9dbbb6] max-w-md mx-auto">
                No hospital quotations have been submitted for this case yet. Verified Indian hospitals and SehatRoute coordinators will post itemized proposals here once reviewed.
              </p>
            </div>
          ) : (
            detail.quotations.map((q) => {
              const medicalTotal =
                Number(q.hospital_charges_inr) +
                Number(q.diagnostics_inr) +
                Number(q.medications_inr) +
                Number(q.consumables_inr) +
                Number(q.taxes_inr);
              const feeTotal = Number(q.sehatroute_fee_inr);
              const travelTotal =
                Number(q.flights_estimate_inr) +
                Number(q.accommodation_estimate_inr) +
                Number(q.transfers_estimate_inr) +
                Number(q.other_expenses_inr);
              const grandTotal = medicalTotal + feeTotal + travelTotal;

              return (
                <div
                  key={q.id}
                  className="rounded-3xl border border-[#6ff2cd]/25 bg-[#052623] p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-white">
                        {q.facility_name} ({q.facility_city})
                      </h3>
                      <p className="text-xs text-[#9dbbb6]">
                        {q.procedure_name} • {q.specialist_name || 'Specialist TBD'} • Status: {q.confirmation_status.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSelectQuotation(q.id)}
                      className="rounded-full bg-[#6ff2cd] px-4 py-2 text-xs font-semibold text-[#022a28]"
                    >
                      Select Hospital Proposal
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl bg-[#031f1d] p-3 border border-[#6ff2cd]/15">
                      <p className="text-[#9dbbb6]">A. Hospital Medical Charges</p>
                      <p className="text-sm font-bold text-white mt-1">{convertFromInr(medicalTotal)}</p>
                    </div>
                    <div className="rounded-xl bg-[#031f1d] p-3 border border-[#6ff2cd]/15">
                      <p className="text-[#9dbbb6]">B. SehatRoute Concierge Fee</p>
                      <p className="text-sm font-bold text-[#6ff2cd] mt-1">{convertFromInr(feeTotal)}</p>
                    </div>
                    <div className="rounded-xl bg-[#031f1d] p-3 border border-[#6ff2cd]/15">
                      <p className="text-[#9dbbb6]">C. Travel &amp; Accommodation</p>
                      <p className="text-sm font-bold text-white mt-1">{convertFromInr(travelTotal)}</p>
                    </div>
                    <div className="rounded-xl bg-[#07332f] p-3 border border-[#6ff2cd]/35">
                      <p className="text-[#cde7e3]">Total Journey Estimate</p>
                      <p className="text-sm font-extrabold text-[#ffb454] mt-1">{convertFromInr(grandTotal)}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: TRAVEL, ACCOMMODATION & VISA */}
      {tab === 'travel' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Plane className="w-4 h-4 text-[#6ff2cd]" />
              <span>Travel, Pickup &amp; Accommodation</span>
            </h3>
            {!detail || detail.travelItems.length === 0 ? (
              <p className="text-xs text-[#9dbbb6]">
                Integration not connected — live airline/hotel APIs await commercial credentials. Staff-confirmed flight itineraries, airport pickups, and hotel reservations will appear here once booked.
              </p>
            ) : (
              <div className="space-y-3">
                {detail.travelItems.map((item) => (
                  <div key={item.id} className="rounded-xl border border-[#6ff2cd]/15 bg-[#031f1d] p-3.5 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold text-white">{item.title}</span>
                      <span className="uppercase text-[#6ff2cd]">{item.status}</span>
                    </div>
                    <p className="text-[#9dbbb6]">
                      {item.category.replace(/_/g, ' ')} {item.provider_or_vendor ? `• ${item.provider_or_vendor}` : ''} {item.booking_reference ? `• Ref: ${item.booking_reference}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">Medical e-Visa Assistance</h3>
              <a
                href="https://indianvisaonline.gov.in/evisa/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6ff2cd] hover:underline"
              >
                <span>Official Govt Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-[#ffb454]">
              SehatRoute provides documentation checklist assistance only and cannot guarantee government visa approval.
            </p>
            {detail?.visa ? (
              <div className="space-y-2.5">
                {detail.visa.checklist_json.map((it) => (
                  <label key={it.id} className="flex items-center gap-2.5 text-xs text-[#e9fbf6] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={it.done}
                      onChange={() => void handleToggleChecklist(it.id)}
                      className="accent-[#6ff2cd]"
                    />
                    <span className={it.done ? 'line-through text-[#7aa8a0]' : ''}>{it.label}</span>
                  </label>
                ))}
                <div className="pt-2 flex gap-2">
                  <input
                    type="text"
                    value={visaRefInput}
                    onChange={(e) => setVisaRefInput(e.target.value)}
                    placeholder="Govt e-Visa Application Reference"
                    className="flex-1 rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      activeId &&
                      apiFetch(`/api/global/cases/${activeId}/visa`, {
                        method: 'PATCH',
                        body: JSON.stringify({ govtApplicationRef: visaRefInput }),
                      })
                    }
                    className="rounded-full bg-[#6ff2cd] px-4 py-2 text-xs font-semibold text-[#022a28]"
                  >
                    Save Ref
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#7aa8a0]">Select or submit a case to manage visa checklist.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: DOCUMENT SHARING */}
      {tab === 'docs' && (
        <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#6ff2cd]">
            <ShieldCheck className="w-5 h-5" />
            <h3 className="text-base font-bold text-white">Explicit Hospital Document Authorization</h3>
          </div>
          <p className="text-xs text-[#9dbbb6]">
            Medical documents are never shared with hotels, drivers, or airlines. Authorize specific reports below only after selecting a treating hospital.
          </p>

          {!detail?.case.selected_facility_id ? (
            <p className="text-xs text-[#ffb454]">
              Select a hospital proposal first under Quotations to authorize medical record sharing.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white">Your Private Uploaded Reports</p>
                {myDocs.length === 0 ? (
                  <p className="text-xs text-[#7aa8a0]">
                    No uploaded reports found. Upload one in <Link to="/app/report-analyzer" className="text-[#6ff2cd] underline">AI Report Analyzer</Link>.
                  </p>
                ) : (
                  myDocs.map((d) => (
                    <div key={d.id} className="rounded-xl border border-[#6ff2cd]/15 bg-[#031f1d] p-3 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-white">{d.original_filename}</span>
                      <button
                        type="button"
                        onClick={() => void handleShareDoc(d.id)}
                        className="rounded-full bg-[#6ff2cd] px-3 py-1 text-[11px] font-semibold text-[#022a28] shrink-0"
                      >
                        Authorize Share
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-white">Currently Shared with Hospital</p>
                {detail.sharedDocuments.length === 0 ? (
                  <p className="text-xs text-[#7aa8a0]">No documents shared yet.</p>
                ) : (
                  detail.sharedDocuments.map((s) => (
                    <div key={s.id} className="rounded-xl border border-[#6ff2cd]/15 bg-[#031f1d] p-3 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate text-white">{s.original_filename}</p>
                        <p className="text-[10px] text-[#9dbbb6]">
                          {s.authorized_by_patient ? `Shared with ${s.facility_name}` : 'Revoked'}
                        </p>
                      </div>
                      {s.authorized_by_patient && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeDoc(s.id)}
                          className="rounded-full border border-red-400/40 px-3 py-1 text-[11px] text-red-300 shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
