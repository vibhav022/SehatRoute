import { useEffect, useState } from 'react';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface FacilityProfile {
  id: string;
  name: string;
  phone: string | null;
  website: string | null;
  emergency_24x7: boolean;
  pmjay_empaneled: boolean;
  cghs_empaneled: boolean;
  verification_status: DataBadgeVariant;
}

export function ProviderProfilePage() {
  const [facility, setFacility] = useState<FacilityProfile | null>(null);
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [emergency24x7, setEmergency24x7] = useState(false);
  const [pmjay, setPmjay] = useState(false);
  const [cghs, setCghs] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ facility: FacilityProfile }>('/api/provider/facility').then((res) => {
      setFacility(res.facility);
      setPhone(res.facility.phone ?? '');
      setWebsite(res.facility.website ?? '');
      setEmergency24x7(res.facility.emergency_24x7);
      setPmjay(res.facility.pmjay_empaneled);
      setCghs(res.facility.cghs_empaneled);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const res = await apiFetch<{ facility: FacilityProfile }>('/api/provider/facility', {
      method: 'PATCH',
      body: JSON.stringify({
        phone: phone || null,
        website: website || null,
        emergency_24x7: emergency24x7,
        pmjay_empaneled: pmjay,
        cghs_empaneled: cghs,
      }),
    });
    setFacility(res.facility);
    setSavedMsg('Profile updated. Facility status set to Needs Refresh for Admin re-check.');
  };

  if (!facility) {
    return <div className="text-sm text-slate-500">Loading facility profile...</div>;
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Facility & Profile</h1>
          <p className="text-xs text-slate-600 mt-1">
            Edits to verified facility details automatically trigger an Admin re-verification check.
          </p>
        </div>
        <DataBadge variant={facility.verification_status} />
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
          {savedMsg}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Facility Name</label>
          <input
            disabled
            value={facility.name}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1 text-sm text-slate-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={emergency24x7}
              onChange={(e) => setEmergency24x7(e.target.checked)}
            />
            <span>24x7 Emergency Services Available</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={pmjay} onChange={(e) => setPmjay(e.target.checked)} />
            <span>PM-JAY (Ayushman Bharat) Empanelled</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={cghs} onChange={(e) => setCghs(e.target.checked)} />
            <span>CGHS Empanelled</span>
          </label>
        </div>

        <button
          type="submit"
          className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          Save & Request Admin Re-check
        </button>
      </form>
    </div>
  );
}
