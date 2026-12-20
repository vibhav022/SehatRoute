import { ArrowUpRight, BadgeCheck, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}

export function GlassCard({ children, className = '', interactive = false }: GlassCardProps) {
  return (
    <div
      className={`sr-glass-card rounded-3xl p-6 shadow-showcase-card ${
        interactive ? 'sr-glass-card-hover' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface ShowcaseFeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: string;
  to?: string;
  className?: string;
}

export function ShowcaseFeatureCard({
  icon: Icon,
  title,
  description,
  badge,
  to,
  className = '',
}: ShowcaseFeatureCardProps) {
  const inner = (
    <GlassCard interactive={Boolean(to)} className={`group h-full flex flex-col justify-between gap-4 ${className}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-showcase-accent/15 border border-showcase-accent/25 text-showcase-accent">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </span>
          {badge && (
            <span className="rounded-full border border-[rgba(190,255,205,0.16)] bg-showcase-bgSecondary px-2.5 py-0.5 text-[11px] font-medium text-showcase-textSecondary">
              {badge}
            </span>
          )}
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-showcase-textPrimary">{title}</h3>
          <p className="text-sm text-showcase-textSecondary leading-relaxed">{description}</p>
        </div>
      </div>
      {to && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-showcase-accent">
          Explore <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      )}
    </GlassCard>
  );

  return to ? (
    <Link to={to} className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-showcase-accent rounded-3xl">
      {inner}
    </Link>
  ) : (
    inner
  );
}

interface ShowcaseProviderCardProps {
  name: string;
  subtitle: string;
  location: string;
  verifiedLabel?: string;
  priceLabel?: string;
  to?: string;
}

export function ShowcaseProviderCard({
  name,
  subtitle,
  location,
  verifiedLabel = 'Verified Directory',
  priceLabel = 'Price not available — request quote',
  to = '/app/discover',
}: ShowcaseProviderCardProps) {
  return (
    <Link
      to={to}
      className="block rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-showcase-accent"
    >
      <GlassCard interactive className="space-y-3 h-full">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-showcase-textPrimary">{name}</h3>
            <p className="text-xs text-showcase-textSecondary mt-0.5">{subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-showcase-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-showcase-accent shrink-0">
            <BadgeCheck className="w-3 h-3" aria-hidden="true" />
            {verifiedLabel}
          </span>
        </div>
        <p className="text-xs text-showcase-textSecondary">{location}</p>
        <p className="text-xs font-medium text-showcase-accentSecondary pt-1 border-t border-[rgba(190,255,205,0.1)]">
          {priceLabel}
        </p>
      </GlassCard>
    </Link>
  );
}
