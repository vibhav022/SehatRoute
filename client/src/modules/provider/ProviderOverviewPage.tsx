import {
  AlertTriangle,
  ArrowRight,
  Building,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  Stethoscope,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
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
  const { t } = useI18n();
  const { user } = useAuth();
  const [data, setData] = useState<ProviderOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ProviderOverviewData>('/api/provider/overview')
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-36 rounded-3xl bg-portal-card animate-pulse" />
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-portal-card animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const providerName = user?.name ? user.name.trim().split(/\s+/)[0] : 'Provider';

  const kpis = [
    {
      label: t.providerPortal.kpis.services,
      value: data.counts.services_count,
      icon: ClipboardList,
      to: '/provider/catalog',
    },
    {
      label: t.providerPortal.kpis.approvedPrices,
      value: data.counts.approved_prices,
      icon: CheckCircle2,
      to: '/provider/catalog',
    },
    {
      label: t.providerPortal.kpis.pendingPrices,
      value: data.counts.pending_prices,
      icon: Clock,
      to: '/provider/catalog',
    },
    {
      label: t.providerPortal.kpis.outdatedPrices,
      value: data.counts.outdated_prices,
      icon: AlertTriangle,
      to: '/provider/catalog',
    },
  ];

  const operationalActions = [
    {
      title: t.providerPortal.actions.catalogTitle,
      desc: t.providerPortal.actions.catalogDesc,
      icon: ClipboardList,
      to: '/provider/catalog',
    },
    {
      title: t.providerPortal.actions.profileTitle,
      desc: t.providerPortal.actions.profileDesc,
      icon: Building,
      to: '/provider/profile',
    },
    {
      title: t.providerPortal.actions.consultsTitle,
      desc: t.providerPortal.actions.consultsDesc,
      icon: Stethoscope,
      to: '/provider/consults',
    },
    {
      title: t.providerPortal.actions.quotesTitle,
      desc: t.providerPortal.actions.quotesDesc,
      icon: FileSpreadsheet,
      to: '/provider/quotes',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Operational Welcome & Facility Identity Banner */}
      <section className="rounded-3xl border border-portal-border bg-portal-card p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-portal-lime">
            {data.facility?.name ?? 'Unlinked Facility'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-portal-textPrimary">
            {t.providerPortal.welcome.prefix}{' '}
            <span className="text-portal-lime">{providerName}!</span>
          </h2>
          <p className="text-sm text-portal-textSecondary max-w-2xl">
            {t.providerPortal.welcome.subtitle}
          </p>
          <p className="text-xs text-portal-textMuted flex items-center gap-1.5 pt-1">
            <Building2 className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
            <span>
              {data.facility?.area ? `${data.facility.area}, ` : ''}
              {data.facility?.city ?? '—'} • {data.facility?.facility_type ?? 'Facility'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {data.facility && <DataBadge variant={data.facility.verification_status} />}
          {data.facility?.is_demo_synthetic && <DataBadge variant="demo" />}
          {data.facility?.abdm_hfr_id && (
            <DataBadge variant="hfr_placeholder" customLabel={`HFR: ${data.facility.abdm_hfr_id}`} />
          )}
        </div>
      </section>

      {/* 4 Operational KPI Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              to={k.to}
              className="rounded-2xl border border-portal-border bg-portal-card p-5 flex items-center justify-between gap-4 hover:border-portal-green/45 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-portal-surface text-portal-lime border border-portal-border">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-2xl font-bold text-portal-textPrimary">{k.value}</p>
                  <p className="text-xs font-medium text-portal-textSecondary truncate mt-0.5">
                    {k.label}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-portal-textMuted shrink-0" aria-hidden="true" />
            </Link>
          );
        })}
      </div>

      {/* Operational Workflows Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {operationalActions.map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className="rounded-2xl border border-portal-border bg-portal-card p-6 flex items-start justify-between gap-4 hover:border-portal-green/45 transition-colors"
            >
              <div className="flex items-start gap-4">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-portal-surface text-portal-lime border border-portal-border">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-portal-textPrimary">
                    {act.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-portal-textSecondary mt-1 leading-relaxed">
                    {act.desc}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-portal-lime shrink-0 mt-1" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
