import { AlertTriangle, ChevronDown, FolderLock, LogOut, Menu, Settings, ShieldCheck, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { LanguageToggle, LocationPill } from '../shared/HeaderControls';
import { NotificationBell } from '../shared/NotificationBell';

interface PatientHeaderProps {
  onOpenMobileMenu: () => void;
}

export function PatientHeader({ onOpenMobileMenu }: PatientHeaderProps) {
  const { t } = useI18n();
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const routeTitles: Record<string, string> = {
    '/app': t.patientPortal.nav.dashboard,
    '/app/copilot': t.patientPortal.nav.copilot,
    '/app/discover': t.patientPortal.nav.discover,
    '/app/costs': t.patientPortal.nav.costs,
    '/app/documents': t.patientPortal.nav.documents,
    '/app/report-analyzer': 'AI Report Analyzer',
    '/app/global': 'SehatRoute Global',
    '/app/vault': t.patientPortal.nav.vault,
    '/app/assistance': t.patientPortal.nav.assistance,
    '/app/consults': t.patientPortal.nav.consultations,
    '/app/family': t.patientPortal.nav.family,
    '/app/blood': t.patientPortal.nav.blood,
    '/app/settings': t.patientPortal.nav.settings,
  };

  const pageTitle = routeTitles[location.pathname] ?? t.portals.patient;
  const displayName = user?.name ?? t.patientPortal.profileMenu.guest;
  const initial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'G';

  return (
    <header className="sticky top-0 z-30 h-[70px] border-b border-[#6ff2cd]/15 bg-[#022a28]/88 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#6ff2cd]/25 bg-[#052623] text-white"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>
        <h1 className="text-sm sm:text-base font-semibold text-white truncate">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <a
          href="tel:112"
          className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-[#e5484d]/40 bg-[#e5484d]/15 px-3 py-1.5 text-[11px] font-semibold text-[#ffb3b6] hover:bg-[#e5484d]/25 transition-colors"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-[#ff6b70]" aria-hidden="true" />
          <span>Medical emergency? Call 112 immediately</span>
        </a>

        <div className="hidden lg:block">
          <LocationPill />
        </div>

        <NotificationBell />

        <LanguageToggle variant="teal" />

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="inline-flex items-center gap-2 rounded-full border border-[#6ff2cd]/25 bg-[#052623] pl-1.5 pr-3 py-1 text-xs font-medium text-white hover:border-[#6ff2cd]/60 transition-colors"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#6ff2cd] text-[#022a28] font-bold text-xs">
              {initial}
            </span>
            <span className="hidden sm:inline max-w-[130px] truncate">{displayName}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#9dbbb6]" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#6ff2cd]/25 bg-[#042421] p-2 shadow-2xl z-50 space-y-1">
              {isAuthenticated ? (
                <>
                  <div className="px-3 py-2 border-b border-[#6ff2cd]/15 mb-1">
                    <p className="text-xs font-semibold text-white truncate">
                      {user?.name}
                    </p>
                    <p className="text-[11px] text-[#7aa8a0] truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/app/vault"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[#cde7e3] hover:bg-[#07332f] hover:text-white"
                  >
                    <FolderLock className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.profile}</span>
                  </Link>
                  <Link
                    to="/app/settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[#cde7e3] hover:bg-[#07332f] hover:text-white"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.settings}</span>
                  </Link>
                  <Link
                    to="/privacy-consent"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[#cde7e3] hover:bg-[#07332f] hover:text-white"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.privacy}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout().then(() => navigate('/login'));
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-red-300 hover:bg-red-950/40"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.logout}</span>
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#6ff2cd] hover:bg-[#07332f]"
                >
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.patientPortal.profileMenu.signIn}</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
