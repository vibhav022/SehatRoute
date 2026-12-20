import {
  ArrowRight,
  BadgeCheck,
  Droplets,
  HandHeart,
  IndianRupee,
  LayoutDashboard,
  ScrollText,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { BrandLogo } from '../showcase';

export function AdminSidebar() {
  const { t } = useI18n();

  const navItems = [
    { to: '/admin', label: t.adminPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/admin/facilities', label: t.adminPortal.nav.facilities, icon: BadgeCheck, end: false },
    { to: '/admin/prices', label: t.adminPortal.nav.prices, icon: IndianRupee, end: false },
    { to: '/admin/assistance', label: t.adminPortal.nav.assistance, icon: HandHeart, end: false },
    { to: '/admin/blood-reviews', label: t.adminPortal.nav.bloodReviews, icon: Droplets, end: false },
    { to: '/admin/audit', label: t.adminPortal.nav.auditLogs, icon: ScrollText, end: false },
    { to: '/admin/settings', label: t.adminPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <aside className="hidden md:flex md:w-[245px] md:flex-col justify-between border-r border-admin-border bg-admin-sidebar px-3.5 py-5 shrink-0">
      <div className="space-y-6">
        <div className="px-2">
          <BrandLogo variant="dark" label={t.brand} />
          <p className="text-[11px] text-admin-textMuted pl-11 -mt-1">
            Your Health. Our Route.
          </p>
        </div>

        <nav className="space-y-1" aria-label="Admin Portal">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-admin-elevated text-admin-textPrimary border border-admin-border'
                      : 'text-admin-textSecondary hover:bg-admin-card/70 hover:text-admin-textPrimary border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-admin-lime' : 'text-admin-textMuted'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Security Card */}
      <div className="mt-6 rounded-2xl border border-admin-border bg-admin-card p-4 space-y-2.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-admin-elevated text-admin-lime">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <p className="text-xs font-medium text-admin-textPrimary leading-snug">
            {t.adminPortal.trustCard.title}
          </p>
        </div>
        <Link
          to="/privacy-consent"
          className="inline-flex items-center gap-1 text-xs font-semibold text-admin-lime hover:underline"
        >
          <span>{t.adminPortal.trustCard.cta}</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
