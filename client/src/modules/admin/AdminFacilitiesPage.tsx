import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface FacilityRow {
  id: string;
  is_demo_synthetic: boolean;
  name: string;
  facility_type: string;
  abdm_hfr_id: string | null;
  area: string | null;
  city: string;
  city_tier: string;
  phone: string | null;
  accreditation: string;
  pmjay_empaneled: boolean;
  emergency_24x7: boolean;
  verification_status: 'verified' | 'pending' | 'needs_refresh' | 'rejected';
}

interface DoctorRow {
  id: string;
  is_demo_synthetic: boolean;
  full_name: string;
  registration_no: string;
  state_medical_council: string;
  qualification: string;
  specialty: string;
  specialty_evidence: string | null;
  facility_name: string | null;
  verification_status: 'verified' | 'pending' | 'needs_refresh' | 'rejected';
}

const STATUS_BADGE: Record<string, DataBadgeVariant> = {
  verified: 'verified',
  pending: 'pending',
  needs_refresh: 'needs_refresh',
  rejected: 'rejected',
};

export function AdminFacilitiesPage() {
  const [tab, setTab] = useState<'facilities' | 'doctors'>('facilities');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [doctors, setDoctors] = useState<DoctorRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Add facility form
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'hospital' | 'clinic' | 'diagnostic_center'>('hospital');
  const [newAddress, setNewAddress] = useState('');
  const [newArea, setNewArea] = useState('');
  const [newHfr, setNewHfr] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [facRes, docRes] = await Promise.all([
        apiFetch<{ facilities: FacilityRow[] }>('/api/admin/facilities'),
        apiFetch<{ doctors: DoctorRow[] }>('/api/admin/doctors'),
      ]);
      setFacilities(facRes.facilities);
      setDoctors(docRes.doctors);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateFacilityStatus = async (id: string, verification_status: string) => {
    await apiFetch(`/api/admin/facilities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status }),
    });
    await loadData();
  };

  const updateDoctorStatus = async (id: string, verification_status: string) => {
    await apiFetch(`/api/admin/doctors/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status }),
    });
    await loadData();
  };

  const handleCreateFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/facilities', {
      method: 'POST',
      body: JSON.stringify({
        name: newName,
        facility_type: newType,
        address_line: newAddress,
        area: newArea || null,
        abdm_hfr_id: newHfr || null,
        city: 'Indore',
        state: 'Madhya Pradesh',
        city_tier: 'Y',
        is_demo_synthetic: true,
        verification_status: 'pending',
      }),
    });
    setModalOpen(false);
    setNewName('');
    setNewAddress('');
    setNewArea('');
    setNewHfr('');
    await loadData();
  };

  const filteredFacilities = facilities.filter(
    (f) => statusFilter === 'all' || f.verification_status === statusFilter
  );
  const filteredDoctors = doctors.filter(
    (d) => statusFilter === 'all' || d.verification_status === statusFilter
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Facilities & Doctors Verification</h1>
          <p className="text-sm text-slate-600">
            Verify facility credentials, ABDM HFR placeholders, and NMC doctor registrations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" />
          Add Facility
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Tabs & Status Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('facilities')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'facilities' ? 'bg-teal-600 text-white' : 'text-slate-600'
            }`}
          >
            Facilities ({facilities.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('doctors')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'doctors' ? 'bg-teal-600 text-white' : 'text-slate-600'
            }`}
          >
            Doctors ({doctors.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['all', 'pending', 'needs_refresh', 'verified', 'rejected'].map((st) => (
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
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {tab === 'facilities' ? (
        <div className="space-y-3">
          {filteredFacilities.map((f) => (
            <div
              key={f.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">{f.name}</span>
                  <DataBadge variant={STATUS_BADGE[f.verification_status] ?? 'pending'} />
                  {f.is_demo_synthetic && <DataBadge variant="demo" />}
                  {f.abdm_hfr_id && <DataBadge variant="hfr_placeholder" customLabel={`HFR: ${f.abdm_hfr_id}`} />}
                </div>
                <p className="text-xs text-slate-600">
                  {f.facility_type} • {f.area ? `${f.area}, ` : ''}
                  {f.city} (Tier {f.city_tier}) • Accreditation: {f.accreditation}
                  {f.pmjay_empaneled ? ' • PM-JAY' : ''}
                  {f.emergency_24x7 ? ' • 24x7 Emergency' : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void updateFacilityStatus(f.id, 'verified')}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => void updateFacilityStatus(f.id, 'needs_refresh')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Needs Refresh
                </button>
                <button
                  type="button"
                  onClick={() => void updateFacilityStatus(f.id, 'rejected')}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDoctors.map((d) => (
            <div
              key={d.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">{d.full_name}</span>
                  <DataBadge variant={STATUS_BADGE[d.verification_status] ?? 'pending'} />
                  {d.is_demo_synthetic && <DataBadge variant="demo" />}
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    Evidence: {d.specialty_evidence || 'unverified'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {d.qualification} • {d.specialty} • Reg: <strong>{d.registration_no}</strong> (
                  {d.state_medical_council})
                  {d.facility_name ? ` • ${d.facility_name}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void updateDoctorStatus(d.id, 'verified')}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => void updateDoctorStatus(d.id, 'pending')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Mark Pending
                </button>
                <button
                  type="button"
                  onClick={() => void updateDoctorStatus(d.id, 'rejected')}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Facility Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Add Demo / Pilot Facility</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateFacility(e)} className="space-y-3">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Facility Name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={newType}
                onChange={(e) =>
                  setNewType(e.target.value as 'hospital' | 'clinic' | 'diagnostic_center')
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="hospital">Hospital</option>
                <option value="clinic">Clinic</option>
                <option value="diagnostic_center">Diagnostic Center</option>
              </select>
              <input
                required
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Address Line"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                placeholder="Area (e.g. Vijay Nagar)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                value={newHfr}
                onChange={(e) => setNewHfr(e.target.value)}
                placeholder="ABDM HFR Placeholder ID (optional)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Save to Pending Queue
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
