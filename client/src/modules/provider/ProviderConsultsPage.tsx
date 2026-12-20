import { Download, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface ProviderConsult {
  id: string;
  patient_name_confirmed: string;
  patient_age_confirmed: number;
  initiated_by: string;
  guardian_name: string | null;
  reason_summary: string | null;
  status: string;
  provider_note: string | null;
  slot_date: string;
  start_time: string;
  mode: string;
  doctor_name: string;
  sharedDocuments: Array<{
    share_id: string;
    original_filename: string;
    expires_at: string;
  }>;
}

interface ProviderSlot {
  id: string;
  doctor_name: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  mode: string;
  is_free_offer: boolean;
  fee_inr: string | null;
  status: string;
}

interface DoctorOption {
  id: string;
  full_name: string;
  specialty: string;
}

const STATUS_BADGE: Record<string, DataBadgeVariant> = {
  requested: 'pending',
  accepted: 'verified',
  completed: 'approved',
  declined: 'rejected',
  cancelled: 'outdated',
};

export function ProviderConsultsPage() {
  const [tab, setTab] = useState<'requests' | 'slots'>('requests');
  const [consults, setConsults] = useState<ProviderConsult[]>([]);
  const [slots, setSlots] = useState<ProviderSlot[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  // Create slot state
  const [doctorId, setDoctorId] = useState('');
  const [slotDate, setSlotDate] = useState(() =>
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:20');
  const [mode, setMode] = useState<'in_person' | 'video' | 'audio'>('video');
  const [isFree, setIsFree] = useState(false);
  const [feeInr, setFeeInr] = useState('500');
  const [termsNote, setTermsNote] = useState('');

  const loadData = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      apiFetch<{ consultations: ProviderConsult[] }>('/api/provider/consultations'),
      apiFetch<{ slots: ProviderSlot[]; doctors: DoctorOption[] }>('/api/provider/slots'),
    ]);
    setConsults(cRes.consultations);
    setSlots(sRes.slots);
    setDoctors(sRes.doctors);
    if (!doctorId && sRes.doctors[0]) setDoctorId(sRes.doctors[0].id);
  }, [doctorId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateConsult = async (id: string, status: 'accepted' | 'declined' | 'completed') => {
    await apiFetch(`/api/provider/consultations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, provider_note: noteById[id] || null }),
    });
    await loadData();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Provider Consultations</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Manage consultation slots, accept or complete requests, and view actively shared patient
          documents.
        </p>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'requests' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          Incoming Requests ({consults.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('slots')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'slots' ? 'bg-teal-600 text-white' : 'text-slate-600'
          }`}
        >
          Manage Slots ({slots.length})
        </button>
      </div>

      {tab === 'requests' ? (
        <div className="space-y-3">
          {consults.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No consultation requests yet.
            </div>
          )}
          {consults.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {c.patient_name_confirmed} (Age {c.patient_age_confirmed})
                    </span>
                    <DataBadge variant={STATUS_BADGE[c.status] ?? 'pending'} />
                  </div>
                  <p className="text-slate-600">
                    {c.doctor_name} • {String(c.slot_date).slice(0, 10)} {c.start_time} ({c.mode})
                    {c.guardian_name ? ` • Guardian: ${c.guardian_name}` : ''}
                  </p>
                  {c.reason_summary && <p className="text-slate-700 mt-1">{c.reason_summary}</p>}
                </div>
              </div>

              {c.sharedDocuments.length > 0 && (
                <div className="rounded-xl bg-canvas border border-slate-200 p-2.5 space-y-1">
                  <p className="font-semibold text-slate-700">Actively Shared Documents:</p>
                  <div className="flex flex-wrap gap-2">
                    {c.sharedDocuments.map((sd) => (
                      <a
                        key={sd.share_id}
                        href={`/api/provider/shared-documents/${sd.share_id}/file`}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800"
                      >
                        <Download className="w-3 h-3" /> {sd.original_filename}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {['requested', 'accepted'].includes(c.status) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    value={noteById[c.id] ?? ''}
                    onChange={(e) => setNoteById((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Brief visit confirmation note..."
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  {c.status === 'requested' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void updateConsult(c.id, 'accepted')}
                        className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateConsult(c.id, 'declined')}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-800"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {c.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => void updateConsult(c.id, 'completed')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/provider/slots', {
                method: 'POST',
                body: JSON.stringify({
                  doctor_id: doctorId,
                  slot_date: slotDate,
                  start_time: startTime,
                  end_time: endTime,
                  mode,
                  is_free_offer: isFree,
                  fee_inr: isFree ? 0 : feeInr ? Number(feeInr) : null,
                  terms_note: termsNote || null,
                }),
              });
              setTermsNote('');
              await loadData();
            }}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm grid sm:grid-cols-3 gap-3 text-xs"
          >
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} ({d.specialty})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={slotDate}
              onChange={(e) => setSlotDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                placeholder="10:00"
                className="rounded-xl border border-slate-200 px-2.5 py-2"
              />
              <input
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                placeholder="10:20"
                className="rounded-xl border border-slate-200 px-2.5 py-2"
              />
            </div>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'in_person' | 'video' | 'audio')}
              className="rounded-xl border border-slate-200 px-3 py-2"
            >
              <option value="video">Video</option>
              <option value="in_person">In-Person</option>
              <option value="audio">Audio</option>
            </select>
            <input
              type="number"
              disabled={isFree}
              value={isFree ? '0' : feeInr}
              onChange={(e) => setFeeInr(e.target.value)}
              placeholder="Fee ₹"
              className="rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-100"
            />
            <input
              value={termsNote}
              onChange={(e) => setTermsNote(e.target.value)}
              placeholder="Terms note (required for free offer)"
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <label className="flex items-center gap-2 sm:col-span-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => setIsFree(e.target.checked)}
              />
              <span>Mark as Free Consultation Offer</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="w-4 h-4" /> Publish Slot
            </button>
          </form>

          <div className="space-y-2">
            {slots.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{s.doctor_name}</span> •{' '}
                  {String(s.slot_date).slice(0, 10)} {s.start_time}–{s.end_time} ({s.mode}) •{' '}
                  {s.is_free_offer ? 'FREE OFFER' : s.fee_inr ? `₹${s.fee_inr}` : 'Fee at desk'}
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold uppercase text-slate-700">
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
