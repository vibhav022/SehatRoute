import { AlertTriangle, ArrowRight, BadgeCheck, Clock, IndianRupee, ScrollText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

interface AdminOverview {
  verified_facilities: number;
  pending_facilities: number;
  pending_doctors: number;
  approved_prices: number;
  pending_prices: number;
  outdated_prices: number;
  rejected_prices: number;
  services_count: number;
  audit_events_count: number;
}

export function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ overview: AdminOverview }>('/api/admin/overview')
      .then((res) => setOverview(res.overview))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!overview) {
    return <div className="text-sm text-slate-500">Loading admin overview...</div>;
  }

  const kpis = [
    {
      label: 'Verified Facilities',
      value: overview.verified_facilities,
      icon: BadgeCheck,
      tone: 'text-teal-700 bg-teal-50 border-teal-200',
      to: '/admin/facilities',
    },
    {
      label: 'Pending Facilities & Doctors',
      value: overview.pending_facilities + overview.pending_doctors,
      icon: Clock,
      tone: 'text-amber-800 bg-amber-50 border-amber-200',
      to: '/admin/facilities',
    },
    {
      label: 'Pending / Outdated Prices',
      value: overview.pending_prices + overview.outdated_prices,
      icon: AlertTriangle,
      tone: 'text-orange-800 bg-orange-50 border-orange-200',
      to: '/admin/prices',
    },
    {
      label: 'Approved Price & CGHS Rows',
      value: overview.approved_prices,
      icon: IndianRupee,
      tone: 'text-sky-800 bg-sky-50 border-sky-200',
      to: '/admin/prices',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Verification Console</h1>
        <p className="text-sm text-slate-600 mt-1">
          Monitor data freshness, moderate price truth, and verify facilities & doctors.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              to={k.to}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-500 transition-colors space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className={`inline-flex rounded-lg border p-2 ${k.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{k.value}</p>
                <p className="text-xs font-medium text-slate-600 mt-0.5">{k.label}</p>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Link
          to="/admin/facilities"
          className="rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-500 flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">Review Pending Facilities & Doctors</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {overview.pending_facilities} facilities • {overview.pending_doctors} doctors waiting
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-teal-700" />
        </Link>

        <Link
          to="/admin/prices"
          className="rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-500 flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">Moderate Price Observations</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {overview.pending_prices} pending • {overview.outdated_prices} outdated •{' '}
              {overview.services_count} services
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-teal-700" />
        </Link>

        <Link
          to="/admin/audit"
          className="rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-500 flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">Inspect Platform Audit Logs</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {overview.audit_events_count} recorded governance events
            </p>
          </div>
          <ScrollText className="w-4 h-4 text-teal-700" />
        </Link>
      </div>
    </div>
  );
}
