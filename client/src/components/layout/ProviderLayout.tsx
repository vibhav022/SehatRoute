import {
  Building,
  ClipboardList,
  FileSpreadsheet,
  HeartPulse,
  LayoutDashboard,
  Stethoscope,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { EmergencyBanner } from '../shared/EmergencyBanner';
import { LanguageToggle, UserSessionControl } from '../shared/HeaderControls';
import { NotificationBell } from '../shared/NotificationBell';

export function ProviderLayout() {
  const { t } = useI18n();

  const links = [
    { to: '/provider', label: t.nav.providerHome, icon: LayoutDashboard, end: true },
    { to: '/provider/profile', label: t.nav.providerProfile, icon: Building, end: false },
    { to: '/provider/catalog', label: t.nav.providerCatalog, icon: ClipboardList, end: false },
    { to: '/provider/consults', label: t.nav.providerConsults, icon: Stethoscope, end: false },
    { to: '/provider/quotes', label: t.nav.providerQuotes, icon: FileSpreadsheet, end: false },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <EmergencyBanner />

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 font-bold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-showcase-bg text-showcase-accent shadow-sm">
                <HeartPulse className="w-4 h-4" />
              </span>
              <span className="text-base hidden sm:inline">{t.brand}</span>
            </Link>
            <span className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-full px-2.5 py-0.5">
              {t.portals.provider}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <UserSessionControl />
            <LanguageToggle />
            <NotificationBell />
          </div>
        </div>

        {/* Mobile horizontal nav */}
        <div className="flex md:hidden overflow-x-auto border-t border-slate-100 px-3 py-2 gap-2">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  isActive ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'text-slate-600'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </header>

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <aside className="hidden md:flex md:w-64 md:flex-col border-r border-[rgba(190,255,205,0.12)] bg-showcase-bgSecondary px-3 py-5 gap-1 shrink-0">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-showcase-accent/15 text-showcase-accent border border-showcase-accent/30'
                      : 'text-showcase-textSecondary hover:bg-white/5 hover:text-showcase-textPrimary'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </aside>

        <main className="flex-1 p-4 sm:p-6 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
