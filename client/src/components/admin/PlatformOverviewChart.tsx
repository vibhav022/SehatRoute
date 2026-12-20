import { BarChart3 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '../../i18n/I18nContext';

export interface AuditLogRow {
  id: string;
  action: string;
  actor_role: string | null;
  actor_name: string | null;
  resource_type: string;
  resource_id: string | null;
  created_at: string;
}

interface PlatformOverviewChartProps {
  auditLogs: AuditLogRow[];
  loading?: boolean;
}

export function PlatformOverviewChart({
  auditLogs,
  loading = false,
}: PlatformOverviewChartProps) {
  const { t } = useI18n();
  const [days, setDays] = useState<7 | 30 | 90>(30);

  const chartData = useMemo(() => {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const buckets = new Map<string, number>();

    for (const log of auditLogs) {
      const ts = new Date(log.created_at).getTime();
      if (Number.isNaN(ts) || ts < cutoff) continue;
      const key = new Date(ts).toISOString().slice(0, 10);
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([iso, count]) => ({
        date: new Date(iso).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        events: count,
      }));
  }, [auditLogs, days]);

  return (
    <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4 h-full flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-4 h-4 text-admin-lime" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-admin-textPrimary">
              {t.adminPortal.overview.title}
            </h3>
            <p className="text-xs text-admin-textSecondary">
              {t.adminPortal.overview.subtitle}
            </p>
          </div>
        </div>

        <select
          aria-label="Date window"
          value={days}
          onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
          className="rounded-xl border border-admin-border bg-admin-elevated px-3 py-1.5 text-xs font-medium text-admin-textPrimary focus:border-admin-lime focus:outline-none"
        >
          <option value={7}>{t.adminPortal.overview.last7}</option>
          <option value={30}>{t.adminPortal.overview.last30}</option>
          <option value={90}>{t.adminPortal.overview.last90}</option>
        </select>
      </div>

      {loading ? (
        <div className="h-56 rounded-2xl bg-admin-elevated animate-pulse" />
      ) : chartData.length === 0 ? (
        <div className="h-56 rounded-2xl border border-dashed border-admin-border bg-admin-secondary/60 flex items-center justify-center p-6 text-center text-xs text-admin-textSecondary">
          {t.adminPortal.overview.empty}
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="srAdminArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#AFCB76" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#AFCB76" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#2B3A2E" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: '#7C897D', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#7C897D', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#101A13',
                  borderColor: '#2B3A2E',
                  borderRadius: 12,
                  color: '#E9EFE8',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="events"
                stroke="#AFCB76"
                strokeWidth={2.2}
                fill="url(#srAdminArea)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
