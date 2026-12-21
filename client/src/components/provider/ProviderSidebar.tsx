import {
  ArrowRight,
  Building,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { BrandLogo } from '../showcase';

export function ProviderSidebar() {
  const { t } = useI18n();

  const navItems = [
    { to: '/provider', label: t.providerPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/provider/profile', label: t.providerPortal.nav.profile, icon: Building, end: false },
    { to: '/provider/catalog', label: t.providerPortal.nav.catalog, icon: ClipboardList, end: false },
    { to: '/provider/consults', label: t.providerPortal.nav.consults, icon: Stethoscope, end: false },
    { to: '/provider/quotes', label: t.providerPortal.nav.quotes, icon: FileSpreadsheet, end: false },
    { to: '/provider/settings', label: t.providerPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <aside className="hidden md:flex md:w-[240px] md:flex-col justify-between border-r border-portal-border bg-portal-sidebar px-3.5 py-5 shrink-0">
      <div className="space-y-6">
        <div className="px-2">
          <BrandLogo variant="dark" label={t.brand} />
          <p className="text-[11px] text-portal-textMuted pl-11 -mt-1">
            Your Health. Our Route.
          </p>
        </div>

        <nav className="space-y-1" aria-label="Provider Portal">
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
                      ? 'bg-[#203B28] text-portal-textPrimary border border-[rgba(185,214,107,0.22)]'
                      : 'text-portal-textSecondary hover:bg-portal-card/70 hover:text-portal-textPrimary border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-portal-lime' : 'text-portal-textMuted'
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

      {/* Bottom Privacy & Verification Card */}
      <div className="mt-6 rounded-2xl border border-portal-border bg-portal-card p-4 space-y-2.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-portal-surface text-portal-lime">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <p className="text-xs font-medium text-portal-textPrimary leading-snug">
            {t.providerPortal.trustCard.title}
          </p>
        </div>
        <Link
          to="/privacy-consent"
          className="inline-flex items-center gap-1 text-xs font-semibold text-portal-lime hover:underline"
        >
          <span>{t.providerPortal.trustCard.cta}</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
