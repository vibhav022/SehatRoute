import { Building2, CheckCircle2, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { apiFetch } from '../../lib/api';

interface ProviderOverviewData {
  facility: {
    id: string;
    name: string;
    is_demo_synthetic: boolean;
    city: string;
    area: string | null;
    facility_type: string;
    abdm_hfr_id: string | null;
    verification_status: DataBadgeVariant;
    accreditation: string;
  } | null;
  counts: {
    services_count: number;
    approved_prices: number;
    pending_prices: number;
    outdated_prices: number;
  };
}

export function ProviderOverviewPage() {
  const [data, setData] = useState<ProviderOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ProviderOverviewData>('/api/provider/overview')
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-500">Loading provider overview...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Building2 className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {data.facility?.name ?? 'Unlinked Facility'}
              </h1>
              <p className="text-xs text-slate-500">
                {data.facility?.area ? `${data.facility.area}, ` : ''}
                {data.facility?.city} • {data.facility?.facility_type}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {data.facility && <DataBadge variant={data.facility.verification_status} />}
            {data.facility?.is_demo_synthetic && <DataBadge variant="demo" />}
            {data.facility?.abdm_hfr_id && (
              <DataBadge variant="hfr_placeholder" customLabel={`HFR: ${data.facility.abdm_hfr_id}`} />
            )}
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Active Services</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{data.counts.services_count}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-medium text-teal-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Approved Prices</span>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">{data.counts.approved_prices}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <Clock className="w-3.5 h-3.5" />
            <span>Pending Admin Approval</span>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">{data.counts.pending_prices}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/provider/catalog"
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          Manage Services & Submit Prices
        </Link>
        <Link
          to="/provider/profile"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Update Facility Profile
        </Link>
      </div>
    </div>
  );
}
