import {
  Building2,
  Droplets,
  FileScan,
  FolderLock,
  HandHeart,
  HeartPulse,
  IndianRupee,
  Menu,
  MessageSquareHeart,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { EmergencyBanner } from '../shared/EmergencyBanner';
import { LanguageToggle, LocationPill, UserSessionControl } from '../shared/HeaderControls';
import { NotificationBell } from '../shared/NotificationBell';

export function PatientLayout() {
  const { t } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryTabs = [
    { to: '/app', label: t.nav.copilot, icon: MessageSquareHeart, end: true },
    { to: '/app/discover', label: t.nav.discover, icon: Building2, end: false },
    { to: '/app/costs', label: t.nav.costs, icon: IndianRupee, end: false },
    { to: '/app/documents', label: t.nav.documents, icon: FileScan, end: false },
  ];

  const secondaryLinks = [
    { to: '/app/assistance', label: t.nav.assistance, icon: HandHeart, end: false },
    { to: '/app/consults', label: t.nav.consults, icon: Stethoscope, end: false },
    { to: '/app/vault', label: t.nav.vault, icon: FolderLock, end: false },
    { to: '/app/family', label: t.nav.family, icon: Users, end: false },
    { to: '/app/blood', label: t.nav.blood, icon: Droplets, end: false },
  ];

  const allLinks = [...primaryTabs, ...secondaryLinks];

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <EmergencyBanner />

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 font-bold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
                <HeartPulse className="w-4 h-4" />
              </span>
              <span className="text-base hidden sm:inline">{t.brand}</span>
            </Link>
            <span className="hidden lg:inline-block text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-full px-2.5 py-0.5">
              {t.portals.patient}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <UserSessionControl />
            <LocationPill />
            <LanguageToggle />
            <NotificationBell />
          </div>
        </div>
      </header>

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex md:w-64 md:flex-col border-r border-slate-200 bg-white px-3 py-5 gap-1 shrink-0">
          {allLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 border border-teal-200/70'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-slate-900/40 flex items-end">
          <div className="w-full rounded-t-2xl bg-white p-4 pb-6 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-sm font-semibold text-slate-900">{t.common.more}</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {secondaryLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                        isActive
                          ? 'bg-teal-50 border-teal-200 text-teal-800'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom 5-Tab Bar */}
      <nav
        aria-label="Mobile patient navigation"
        className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-slate-200 bg-white grid grid-cols-5 h-16"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'text-teal-700' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 hover:text-teal-700"
        >
          <Menu className="w-4 h-4" />
          <span>{t.common.more}</span>
        </button>
      </nav>
    </div>
  );
}
