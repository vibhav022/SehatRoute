import {
  Building2,
  Droplets,
  FileSearch,
  Globe2,
  HandHeart,
  LayoutDashboard,
  Menu,
  MessageSquareHeart,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

interface PatientMobileNavigationProps {
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
}

export function PatientMobileNavigation({
  drawerOpen,
  onOpenDrawer,
  onCloseDrawer,
}: PatientMobileNavigationProps) {
  const { t } = useI18n();

  const primaryTabs = [
    { to: '/app', label: t.patientPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/app/copilot', label: t.patientPortal.nav.copilot, icon: MessageSquareHeart, end: false },
    { to: '/app/discover', label: t.patientPortal.nav.discover, icon: Building2, end: false },
    { to: '/app/assistance', label: t.patientPortal.nav.assistance, icon: HandHeart, end: false },
  ];

  const allRoutes = [
    ...primaryTabs,
    { to: '/app/report-analyzer', label: 'AI Report Analyzer', icon: FileSearch, end: false },
    { to: '/app/global', label: 'SehatRoute Global', icon: Globe2, end: false },
    { to: '/app/family', label: t.patientPortal.nav.family, icon: Users, end: false },
    { to: '/app/blood', label: t.patientPortal.nav.blood, icon: Droplets, end: false },
    { to: '/app/settings', label: t.patientPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/75 flex items-end">
          <div className="w-full rounded-t-3xl border-t border-[#6ff2cd]/20 bg-[#021917] p-5 pb-7 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#6ff2cd]/15 pb-3">
              <span className="text-sm font-semibold text-white">
                {t.portals.patient}
              </span>
              <button
                type="button"
                onClick={onCloseDrawer}
                className="p-1.5 rounded-lg text-[#9dbbb6] hover:bg-[#052623]"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {allRoutes.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onCloseDrawer}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                        isActive
                          ? 'bg-[#07332f] border-[#6ff2cd]/35 text-[#6ff2cd]'
                          : 'border-[#6ff2cd]/15 bg-[#052623] text-[#cde7e3]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#6ff2cd]/15 bg-[#021917]/95 backdrop-blur-md grid grid-cols-5 h-16"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                  isActive ? 'text-[#6ff2cd]' : 'text-[#9dbbb6]'
                }`
              }
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-[#9dbbb6]"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>{t.common.more}</span>
        </button>
      </nav>
    </>
  );
}
