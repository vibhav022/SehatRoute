import {
  ArrowRight,
  Building2,
  Droplets,
  FileSearch,
  Globe2,
  HandHeart,
  LayoutDashboard,
  MessageSquareHeart,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export function PatientSidebar() {
  const { t } = useI18n();

  const navItems = [
    { to: '/app', label: t.patientPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/app/copilot', label: t.patientPortal.nav.copilot, icon: MessageSquareHeart, end: false },
    { to: '/app/discover', label: t.patientPortal.nav.discover, icon: Building2, end: false },
    { to: '/app/report-analyzer', label: 'AI Report Analyzer', icon: FileSearch, end: false },
    { to: '/app/global', label: 'SehatRoute Global', icon: Globe2, end: false },
    { to: '/app/assistance', label: t.patientPortal.nav.assistance, icon: HandHeart, end: false },
    { to: '/app/family', label: t.patientPortal.nav.family, icon: Users, end: false },
    { to: '/app/blood', label: t.patientPortal.nav.blood, icon: Droplets, end: false },
    { to: '/app/settings', label: t.patientPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <aside className="hidden md:flex md:w-[244px] md:flex-col justify-between border-r border-[#6ff2cd]/12 bg-[#021715] px-3.5 py-5 shrink-0 relative overflow-hidden">
      <div className="space-y-6 relative z-10">
        <Link
          to="/"
          className="px-2.5 flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white hover:opacity-90"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#6ff2cd] to-[#1aa88a] text-[#022a28] shadow-[0_0_18px_rgba(111,242,205,0.35)]">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
              <path
                d="M12 20.2C12 20.2 4 14.8 4 8.9C4 6.2 6.1 4.2 8.6 4.2C10.1 4.2 11.4 5 12 6.1C12.6 5 13.9 4.2 15.4 4.2C17.9 4.2 20 6.2 20 8.9C20 14.8 12 20.2 12 20.2Z"
                fill="#022a28"
              />
              <path
                d="M7.5 10.5H9.6L10.8 8L12.4 13L13.8 10.5H16.5"
                stroke="#6ff2cd"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>{t.brand}</span>
        </Link>

        <nav className="space-y-1.5" aria-label="Patient Portal">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#6ff2cd] to-[#2bc49f] text-[#022a28] font-bold shadow-[0_8px_22px_rgba(111,242,205,0.22)]'
                      : 'text-[#9dbbb6] hover:bg-[#052623] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#022a28]' : 'text-[#6ff2cd]/75'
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

      {/* Bottom Need Help / Privacy Card + Subtle ECG */}
      <div className="mt-6 space-y-3 relative z-10">
        <div className="rounded-2xl border border-[#6ff2cd]/20 bg-[#052623]/90 p-4 text-center space-y-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#6ff2cd]/15 text-[#6ff2cd] mx-auto">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold text-white">Need Help?</p>
            <p className="text-[11px] text-[#9dbbb6] mt-0.5 leading-snug">
              {t.patientPortal.privacyCard.title}
            </p>
          </div>
          <Link
            to="/privacy-consent"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#6ff2cd] px-4 py-1.5 text-[11px] font-bold text-[#022a28] hover:brightness-95"
          >
            <span>Privacy &amp; Help</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </Link>
        </div>

        <svg viewBox="0 0 210 34" className="w-full h-8 opacity-45" fill="none" aria-hidden="true">
          <path
            d="M0 18 H55 L64 7 L73 29 L82 12 L90 18 H210"
            stroke="#6ff2cd"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </aside>
  );
}
