import { BadgeCheck, Clock, IndianRupee, ScrollText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { AdminQuickActionsGrid } from '../../components/admin/AdminQuickActionsGrid';
import { AdminWelcomeBanner } from '../../components/admin/AdminWelcomeBanner';
import {
  PlatformOverviewChart,
  type AuditLogRow,
} from '../../components/admin/PlatformOverviewChart';
import { RecentActivities } from '../../components/admin/RecentActivities';
import {
  VerificationQueue,
  type VerificationQueueItem,
} from '../../components/admin/VerificationQueue';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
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

interface PendingFacilityRow {
  id: string;
  name: string;
  facility_type: string;
  created_at: string;
}

interface PendingPriceRow {
  id: string;
  service_name?: string;
  facility_name?: string | null;
  created_at: string;
}

export function AdminOverviewPage() {
  const { t } = useI18n();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [queueItems, setQueueItems] = useState<VerificationQueueItem[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.allSettled([
      apiFetch<{ overview: AdminOverview }>('/api/admin/overview'),
      apiFetch<{ auditLogs: AuditLogRow[] }>('/api/admin/audit-logs?limit=100'),
      apiFetch<{ facilities: PendingFacilityRow[] }>('/api/admin/facilities?status=pending'),
      apiFetch<{ prices: PendingPriceRow[] }>('/api/admin/prices?status=pending'),
    ])
      .then(([overviewRes, auditRes, facRes, priceRes]) => {
        if (!active) return;

        if (overviewRes.status === 'fulfilled') {
          setOverview(overviewRes.value.overview);
          setError(null);
        } else {
          setError(overviewRes.reason instanceof Error ? overviewRes.reason.message : 'Unable to load overview');
        }

        if (auditRes.status === 'fulfilled') {
          setAuditLogs(auditRes.value.auditLogs ?? []);
        }

        const pendingItems: VerificationQueueItem[] = [];
        if (facRes.status === 'fulfilled') {
          for (const f of facRes.value.facilities ?? []) {
            pendingItems.push({
              id: f.id,
              name: f.name,
              typeLabel: f.facility_type,
              createdAt: f.created_at,
              to: '/admin/facilities',
              kind: 'facility',
            });
          }
        }
        if (priceRes.status === 'fulfilled') {
          for (const p of priceRes.value.prices ?? []) {
            pendingItems.push({
              id: p.id,
              name: p.service_name || p.facility_name || 'Price Observation',
              typeLabel: 'Price Moderation',
              createdAt: p.created_at,
              to: '/admin/prices',
              kind: 'price',
            });
          }
        }

        pendingItems.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setQueueItems(pendingItems);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-950/50 p-4 text-sm text-red-200">
        {error}
      </div>
    );
  }

  const totalPending =
    (overview?.pending_facilities ?? 0) +
    (overview?.pending_doctors ?? 0) +
    (overview?.pending_prices ?? 0);

  return (
    <div className="space-y-6">
      {/* Section 01: Welcome Banner */}
      <AdminWelcomeBanner adminName={user?.name} />

      {/* Section 02: 4 Platform KPI Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminMetricCard
          icon={BadgeCheck}
          label={t.adminPortal.kpis.verifiedFacilities}
          value={overview?.verified_facilities ?? 0}
          loading={loading}
          to="/admin/facilities"
        />
        <AdminMetricCard
          icon={Clock}
          label={t.adminPortal.kpis.pendingReviews}
          value={totalPending}
          loading={loading}
          to="/admin/facilities"
        />
        <AdminMetricCard
          icon={IndianRupee}
          label={t.adminPortal.kpis.approvedPrices}
          value={overview?.approved_prices ?? 0}
          loading={loading}
          to="/admin/prices"
        />
        <AdminMetricCard
          icon={ScrollText}
          label={t.adminPortal.kpis.auditEvents}
          value={overview?.audit_events_count ?? 0}
          loading={loading}
          to="/admin/audit"
        />
      </div>

      {/* Section 03 & 04: Platform Overview Analytics + Recent Activities */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <PlatformOverviewChart auditLogs={auditLogs} loading={loading} />
        </div>
        <div className="lg:col-span-5">
          <RecentActivities logs={auditLogs} loading={loading} />
        </div>
      </div>

      {/* Section 05 & 06: Verification Queue + Quick Actions */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <VerificationQueue
            items={queueItems}
            totalPendingCount={totalPending}
            loading={loading}
          />
        </div>
        <div className="lg:col-span-5">
          <AdminQuickActionsGrid />
        </div>
      </div>
    </div>
  );
}
