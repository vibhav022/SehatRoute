import { Calendar, ShieldCheck, Stethoscope, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';

interface ConsultSlot {
  id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  mode: string;
  is_free_offer: boolean;
  fee_inr: string | null;
  terms_note: string | null;
  doctor_id: string;
  doctor_name: string;
  qualification: string;
  specialty: string;
  registration_no: string;
  state_medical_council: string;
  specialty_evidence: string | null;
  is_demo_synthetic: boolean;
  facility_id: string;
  facility_name: string;
  city: string;
}

interface MyAppointment {
  id: string;
  status: string;
  slot_date: string;
  start_time: string;
  mode: string;
  is_free_offer: boolean;
  doctor_name: string;
  specialty: string;
  facility_name: string;
  provider_note: string | null;
}

interface VaultDoc {
  id: string;
  original_filename: string;
  doc_type: string;
}

const APPT_BADGE: Record<string, DataBadgeVariant> = {
  requested: 'pending',
  accepted: 'verified',
  confirmed: 'verified',
  completed: 'approved',
  declined: 'rejected',
  cancelled: 'outdated',
};

export function DoctorConnectPage() {
  const { isAuthenticated, user } = useAuth();
  const [tab, setTab] = useState<'browse' | 'mine'>('browse');
  const [slots, setSlots] = useState<ConsultSlot[]>([]);
  const [appointments, setAppointments] = useState<MyAppointment[]>([]);
  const [vaultDocs, setVaultDocs] = useState<VaultDoc[]>([]);
  const [dbOffline, setDbOffline] = useState(false);

  // Filters
  const [specialty, setSpecialty] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);

  // Booking Modal
  const [selectedSlot, setSelectedSlot] = useState<ConsultSlot | null>(null);
  const [patientName, setPatientName] = useState(user?.name ?? '');
  const [patientAge, setPatientAge] = useState<number>(30);
  const [initiatedBy, setInitiatedBy] = useState<'patient' | 'caregiver'>('patient');
  const [guardianName, setGuardianName] = useState('');
  const [consentRecorded, setConsentRecorded] = useState(false);
  const [reasonSummary, setReasonSummary] = useState('');
  const [attachDocIds, setAttachDocIds] = useState<string[]>([]);
  const [shareTtl, setShareTtl] = useState<24 | 72 | 168>(72);
  const [bookError, setBookError] = useState<string | null>(null);
  const [bookSuccess, setBookSuccess] = useState<string | null>(null);

  const loadSlots = useCallback(async () => {
    const params = new URLSearchParams();
    if (specialty.trim()) params.set('specialty', specialty.trim());
    if (modeFilter) params.set('mode', modeFilter);
    if (freeOnly) params.set('freeOnly', 'true');

    try {
      const res = await apiFetch<{ slots: ConsultSlot[] }>(
        `/api/consultations/slots?${params.toString()}`
      );
      setDbOffline(false);
      setSlots(res.slots);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) setDbOffline(true);
    }
  }, [specialty, modeFilter, freeOnly]);

  const loadMine = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [apRes, docRes] = await Promise.all([
        apiFetch<{ requests: MyAppointment[] }>('/api/consultations/mine'),
        apiFetch<{ documents: VaultDoc[] }>('/api/vault/documents'),
      ]);
      setAppointments(apRes.requests);
      setVaultDocs(docRes.documents);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setBookError(null);
    try {
      await apiFetch('/api/consultations/requests', {
        method: 'POST',
        body: JSON.stringify({
          slotId: selectedSlot.id,
          patientNameConfirmed: patientName,
          patientAgeConfirmed: patientAge,
          initiatedBy,
          guardianName: patientAge < 18 ? guardianName : null,
          consentRecorded: initiatedBy === 'caregiver' ? consentRecorded : true,
          reasonSummary,
          attachDocumentIds: attachDocIds,
          shareTtlHours: shareTtl,
        }),
      });
      setBookSuccess(`Consultation request sent to ${selectedSlot.doctor_name}.`);
      setSelectedSlot(null);
      setReasonSummary('');
      setAttachDocIds([]);
      await loadSlots();
      await loadMine();
      setTab('mine');
    } catch (err) {
      setBookError(err instanceof ApiError ? err.message : 'Unable to book slot');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Doctor Connect</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Book verified in-person or telemedicine slots with registered practitioners.
        </p>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 flex items-center gap-2 text-xs text-teal-950">
        <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
        <span>
          <strong>Real Registered Practitioners Only</strong> — AI Never Counsels or Prescribes.
          Telemedicine Practice Guidelines (2020) apply.
        </span>
      </div>

      {bookSuccess && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {bookSuccess}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('browse')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'browse' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Browse Slots ({slots.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('mine')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'mine' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          My Appointments ({appointments.length})
        </button>
      </div>

      {tab === 'browse' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 text-xs">
            <input
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Filter specialty (e.g. Cardiology)..."
              className="rounded-xl border border-slate-200 px-3 py-2 flex-1 min-w-[180px]"
            />
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2"
            >
              <option value="">All Modes</option>
              <option value="in_person">In-Person</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
            </select>
            <label className="inline-flex items-center gap-2 font-semibold text-teal-800 cursor-pointer">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
              />
              <span>Free Consultation Offers Only</span>
            </label>
          </div>

          {dbOffline && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              PostgreSQL is offline — run <code>db:migrate</code> & <code>db:seed:phase7</code> to
              view consultation slots.
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {slots.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{s.doctor_name}</span>
                      {s.is_demo_synthetic && <DataBadge variant="demo" />}
                      {s.is_free_offer && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          FREE CONSULT OFFER
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 mt-0.5">
                      {s.qualification} • <strong>{s.specialty}</strong>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Reg: {s.registration_no} ({s.state_medical_council}) • Evidence:{' '}
                      {s.specialty_evidence ?? 'verified'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-canvas border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal-600" />
                      {String(s.slot_date).slice(0, 10)} • {s.start_time}–{s.end_time} ({s.mode})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {s.facility_name} ({s.city})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-teal-800">
                      {s.is_free_offer
                        ? '₹0 (Free Offer)'
                        : s.fee_inr
                        ? `₹${Number(s.fee_inr).toLocaleString('en-IN')}`
                        : 'Fee at desk'}
                    </p>
                  </div>
                </div>

                {s.terms_note && <p className="text-[11px] text-slate-500">{s.terms_note}</p>}

                <div className="flex justify-end">
                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSlot(s);
                        setPatientName(user?.name ?? '');
                        setBookError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
                    >
                      <Stethoscope className="w-3.5 h-3.5" /> Request Slot
                    </button>
                  ) : (
                    <Link
                      to="/login"
                      className="rounded-xl border border-teal-600 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50"
                    >
                      Sign in to Request
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'mine' && (
        <div className="space-y-3">
          {!isAuthenticated ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <Link to="/login" className="text-sm font-semibold text-teal-700 underline">
                Sign in to view your appointments
              </Link>
            </div>
          ) : appointments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No consultation requests yet.
            </div>
          ) : (
            appointments.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{a.doctor_name}</span>
                    <DataBadge variant={APPT_BADGE[a.status] ?? 'pending'} />
                  </div>
                  <p className="text-slate-600">
                    {a.specialty} • {a.facility_name} • {String(a.slot_date).slice(0, 10)}{' '}
                    {a.start_time} ({a.mode})
                  </p>
                  {a.provider_note && (
                    <p className="text-teal-800 font-medium">Provider Note: {a.provider_note}</p>
                  )}
                  {a.status === 'completed' && (
                    <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                      Verified reviews unlock in Phase 8 for completed visits
                    </span>
                  )}
                </div>

                {['requested', 'accepted', 'pending', 'confirmed'].includes(a.status) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/consultations/${a.id}/cancel`, { method: 'PATCH' });
                      await loadSlots();
                      await loadMine();
                    }}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-800"
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Booking Modal */}
      {selectedSlot && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Request Consultation — {selectedSlot.doctor_name}
              </h2>
              <button type="button" onClick={() => setSelectedSlot(null)} className="text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {bookError}
              </div>
            )}

            <form onSubmit={(e) => void handleBook(e)} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Patient Full Name
                  </label>
                  <input
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Patient Age</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={120}
                    value={patientAge}
                    onChange={(e) => setPatientAge(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              {patientAge < 18 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-1.5">
                  <label className="block font-semibold text-amber-950">
                    Adult Guardian Name (Required for patients under 18)
                  </label>
                  <input
                    required
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Parent / Adult Guardian Name"
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Initiated By</label>
                <select
                  value={initiatedBy}
                  onChange={(e) => setInitiatedBy(e.target.value as 'patient' | 'caregiver')}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="patient">Patient (Implied Consent)</option>
                  <option value="caregiver">Caregiver (Explicit Patient Consent Required)</option>
                </select>
              </div>

              {initiatedBy === 'caregiver' && (
                <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentRecorded}
                    onChange={(e) => setConsentRecorded(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm the patient has given explicit consent for this caregiver-initiated
                    consultation request.
                  </span>
                </label>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Reason Summary (phone/IDs automatically scrubbed)
                </label>
                <textarea
                  rows={2}
                  value={reasonSummary}
                  onChange={(e) => setReasonSummary(e.target.value)}
                  placeholder="Brief symptoms or follow-up context..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              {vaultDocs.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-canvas p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      Attach Vault Documents (Optional)
                    </span>
                    <select
                      value={shareTtl}
                      onChange={(e) => setShareTtl(Number(e.target.value) as 24 | 72 | 168)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                    >
                      <option value={24}>Expires in 24h</option>
                      <option value={72}>Expires in 72h</option>
                      <option value={168}>Expires in 7 days</option>
                    </select>
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {vaultDocs.map((d) => (
                      <label key={d.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={attachDocIds.includes(d.id)}
                          onChange={(e) => {
                            if (e.target.checked) setAttachDocIds((p) => [...p, d.id]);
                            else setAttachDocIds((p) => p.filter((x) => x !== d.id));
                          }}
                        />
                        <span className="truncate">{d.original_filename}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Confirm Consultation Request
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
