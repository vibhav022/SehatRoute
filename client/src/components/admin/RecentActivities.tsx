import { ArrowRight, CheckCircle2, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import type { AuditLogRow } from './PlatformOverviewChart';

interface RecentActivitiesProps {
  logs: AuditLogRow[];
  loading?: boolean;
}

export function RecentActivities({ logs, loading = false }: RecentActivitiesProps) {
  const { t } = useI18n();
  const recent = logs.slice(0, 5);

  return (
    <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4 h-full flex flex-col justify-between">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <History className="w-4 h-4 text-admin-lime" aria-hidden="true" />
          <h3 className="text-base font-semibold text-admin-textPrimary">
            {t.adminPortal.activities.title}
          </h3>
        </div>
        <Link
          to="/admin/audit"
          className="inline-flex items-center gap-1 rounded-full border border-admin-border bg-admin-elevated px-3 py-1 text-xs font-medium text-admin-textPrimary hover:border-admin-green/50"
        >
          <span>{t.adminPortal.activities.viewAll}</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-10 rounded-xl bg-admin-elevated animate-pulse" />
          ))}
        </div>
      ) : recent.length === 0 ? (
        <div className="rounded-xl border border-dashed border-admin-border bg-admin-secondary/60 p-6 text-center text-xs text-admin-textSecondary">
          {t.adminPortal.activities.empty}
        </div>
      ) : (
        <ul className="divide-y divide-admin-border/70">
          {recent.map((log) => (
            <li key={log.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-admin-lime shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-admin-textPrimary truncate">
                    {log.action}
                  </p>
                  <p className="text-[11px] text-admin-textMuted truncate">
                    {log.resource_type}
                    {log.actor_name ? ` • ${log.actor_name}` : ''}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-admin-textMuted shrink-0">
                {new Date(log.created_at).toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
