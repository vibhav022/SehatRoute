import { ArrowRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

interface HealthMetricCardProps {
  icon: LucideIcon;
  label: string;
  value: number | string;
  loading?: boolean;
  actionLabel: string;
  to: string;
}

export function HealthMetricCard({
  icon: Icon,
  label,
  value,
  loading = false,
  actionLabel,
  to,
}: HealthMetricCardProps) {
  return (
    <div className="sr-portal-card rounded-2xl border border-portal-border bg-portal-card p-5 flex items-center justify-between gap-4 hover:border-portal-green/40 transition-colors">
      <div className="flex items-center gap-3.5 min-w-0">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-portal-surface text-portal-lime border border-portal-border">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-portal-textSecondary truncate">{label}</p>
          {loading ? (
            <div className="mt-1.5 h-6 w-12 rounded bg-portal-surface animate-pulse" />
          ) : (
            <p className="text-2xl font-bold text-portal-textPrimary mt-0.5">{value}</p>
          )}
        </div>
      </div>

      <Link
        to={to}
        className="inline-flex items-center gap-1 text-xs font-semibold text-portal-lime hover:underline shrink-0"
      >
        <span>{actionLabel}</span>
        <ArrowRight className="w-3 h-3" aria-hidden="true" />
      </Link>
    </div>
  );
}
