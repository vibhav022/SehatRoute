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
    <div className="sr-portal-card relative overflow-hidden rounded-2xl border border-[#6ff2cd]/18 bg-[#052320]/90 backdrop-blur-md p-5 flex items-center justify-between gap-4 hover:border-[#6ff2cd]/45 transition-colors">
      <svg
        viewBox="0 0 180 48"
        className="pointer-events-none absolute right-14 bottom-1 w-32 h-10 opacity-20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 28 H50 L60 10 L70 40 L80 18 L90 28 H180"
          stroke="#6ff2cd"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10 flex items-center gap-3.5 min-w-0">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#6ff2cd]/12 text-[#6ff2cd] border border-[#6ff2cd]/25">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#9dbbb6] truncate">{label}</p>
          {loading ? (
            <div className="mt-1.5 h-6 w-12 rounded bg-[#07332f] animate-pulse" />
          ) : (
            <p className="text-2xl font-extrabold text-white mt-0.5">{value}</p>
          )}
        </div>
      </div>

      <Link
        to={to}
        className="relative z-10 inline-flex items-center gap-1 text-xs font-semibold text-[#6ff2cd] hover:underline shrink-0"
      >
        <span>{actionLabel}</span>
        <ArrowRight className="w-3 h-3" aria-hidden="true" />
      </Link>
    </div>
  );
}
