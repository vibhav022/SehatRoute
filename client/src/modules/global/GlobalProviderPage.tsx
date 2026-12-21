import { Globe2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

interface ProviderGlobalCase {
  id: string;
  case_code: string;
  country_of_residence: string;
  specialty: string;
  procedure_name: string | null;
  medical_summary: string;
  status: string;
}

export function GlobalProviderPage() {
  const [cases, setCases] = useState<ProviderGlobalCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [procedureName, setProcedureName] = useState('');
  const [hospitalChargesInr, setHospitalChargesInr] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ cases: ProviderGlobalCase[] }>('/api/global/provider/cases')
      .then((res) => {
        setCases(res.cases);
        if (res.cases[0]) setSelectedCaseId(res.cases[0].id);
      })
      .catch(() => {});
  }, []);

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !procedureName || !hospitalChargesInr) return;
    await apiFetch(`/api/global/provider/cases/${selectedCaseId}/quotations`, {
      method: 'POST',
      body: JSON.stringify({
        procedureName,
        hospitalChargesInr: Number(hospitalChargesInr),
      }),
    });
    setSavedMsg('Itemized hospital quotation submitted.');
    setProcedureName('');
    setHospitalChargesInr('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <Globe2 className="w-6 h-6 text-portal-lime" />
        <div>
          <h1 className="text-2xl font-bold text-portal-textPrimary">Global Patient Proposals</h1>
          <p className="text-xs text-portal-textSecondary">
            Tenant-isolated international patient enquiries assigned to your hospital.
          </p>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-portal-lime/40 bg-portal-surface p-3 text-xs text-portal-lime">
          {savedMsg}
        </div>
      )}

      {cases.length === 0 ? (
        <div className="rounded-2xl border border-portal-border bg-portal-card p-6 text-xs text-portal-textSecondary">
          No international patient cases are currently assigned to your facility.
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            {cases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCaseId(c.id)}
                className={`w-full text-left rounded-2xl border p-4 text-xs space-y-1 ${
                  selectedCaseId === c.id
                    ? 'border-portal-lime bg-portal-surface'
                    : 'border-portal-border bg-portal-card'
                }`}
              >
                <p className="font-bold text-portal-lime">{c.case_code} • {c.country_of_residence}</p>
                <p className="font-semibold text-portal-textPrimary">{c.specialty}</p>
                <p className="text-portal-textSecondary">{c.medical_summary}</p>
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleSubmitQuote(e)} className="rounded-2xl border border-portal-border bg-portal-card p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-portal-textPrimary">Submit Itemized Treatment Proposal</h2>
            <input
              required
              placeholder="Procedure Name *"
              value={procedureName}
              onChange={(e) => setProcedureName(e.target.value)}
              className="w-full rounded-xl border border-portal-border bg-portal-bg px-3.5 py-2.5 text-portal-textPrimary"
            />
            <input
              required
              type="number"
              min={0}
              placeholder="Hospital Medical Charges (INR) *"
              value={hospitalChargesInr}
              onChange={(e) => setHospitalChargesInr(e.target.value)}
              className="w-full rounded-xl border border-portal-border bg-portal-bg px-3.5 py-2.5 text-portal-textPrimary"
            />
            <button type="submit" className="rounded-full bg-portal-lime px-5 py-2 font-semibold text-portal-bg">
              Submit Hospital Quotation
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
