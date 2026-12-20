import { ArrowRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

interface AdminMetricCardProps {
  icon: LucideIcon;
  label: string;
  value: number;
  loading?: boolean;
  to: string;
}

export function AdminMetricCard({
  icon: Icon,
  label,
  value,
  loading = false,
  to,
}: AdminMetricCardProps) {
  return (
    <Link
      to={to}
      className="rounded-2xl border border-admin-border bg-admin-card p-5 flex items-center justify-between gap-4 hover:border-admin-green/45 transition-colors"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-admin-elevated text-admin-lime border border-admin-border">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          {loading ? (
            <div className="h-7 w-14 rounded bg-admin-elevated animate-pulse" />
          ) : (
            <p className="text-2xl font-bold text-admin-textPrimary">
              {value.toLocaleString()}
            </p>
          )}
          <p className="text-xs font-medium text-admin-textSecondary truncate mt-0.5">{label}</p>
        </div>
      </div>

      <ArrowRight className="w-4 h-4 text-admin-textMuted shrink-0" aria-hidden="true" />
    </Link>
  );
}
