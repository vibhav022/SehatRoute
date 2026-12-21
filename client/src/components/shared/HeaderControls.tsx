import { Globe, LogOut, MapPin, Navigation } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLocationContext } from '../../contexts/LocationContext';
import { useI18n } from '../../i18n/I18nContext';

export function LanguageToggle({ variant = 'light' }: { variant?: 'light' | 'dark' | 'teal' }) {
  const { language, toggleLanguage, t } = useI18n();
  const isDark = variant === 'dark';
  const isTeal = variant === 'teal';

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        isTeal
          ? 'border-[#6ff2cd]/30 bg-[#031f1d]/85 text-[#e9fbf6] hover:border-[#6ff2cd]'
          : isDark
          ? 'border-[rgba(190,255,205,0.18)] bg-showcase-card/80 text-showcase-textPrimary hover:border-showcase-accent/40'
          : 'rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
      aria-label="Switch language"
    >
      <Globe
        className={`w-3.5 h-3.5 ${
          isTeal ? 'text-[#6ff2cd]' : isDark ? 'text-showcase-accent' : 'text-teal-600'
        }`}
        aria-hidden="true"
      />
      <span
        className={
          language === 'en'
            ? isTeal
              ? 'text-[#6ff2cd]'
              : isDark
              ? 'text-showcase-accent'
              : 'text-teal-700'
            : isTeal
            ? 'text-[#9dbbb6]/70'
            : isDark
            ? 'text-showcase-textSecondary/60'
            : 'text-slate-400'
        }
      >
        {t.languageToggle.en}
      </span>
      <span
        className={
          isTeal ? 'text-[#6ff2cd]/40' : isDark ? 'text-showcase-textSecondary/40' : 'text-slate-300'
        }
      >
        |
      </span>
      <span
        className={
          language === 'hi'
            ? isTeal
              ? 'text-[#6ff2cd]'
              : isDark
              ? 'text-showcase-accent'
              : 'text-teal-700'
            : isTeal
            ? 'text-[#9dbbb6]/70'
            : isDark
            ? 'text-showcase-textSecondary/60'
            : 'text-slate-400'
        }
      >
        {t.languageToggle.hi}
      </span>
    </button>
  );
}

export function LocationPill() {
  const { label, city, pincode, mode, isDetecting, gpsError, requestBrowserLocation, setManualLocation } =
    useLocationContext();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [cityInput, setCityInput] = useState(city || 'Indore');
  const [pinInput, setPinInput] = useState(pincode ?? '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setManualLocation({ city: cityInput, pincode: pinInput });
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#6ff2cd]/30 bg-[#031f1d]/85 px-3 py-1.5 text-xs font-medium text-[#e9fbf6] hover:border-[#6ff2cd] transition-colors"
      >
        <MapPin className="w-3.5 h-3.5 text-[#6ff2cd]" aria-hidden="true" />
        {mode === 'gps' && (
          <span className="h-1.5 w-1.5 rounded-full bg-[#6ff2cd] animate-pulse" aria-hidden="true" />
        )}
        <span className="max-w-[170px] truncate">
          {isDetecting ? 'Detecting live GPS...' : label}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#6ff2cd]/25 bg-[#042421] p-4 shadow-2xl z-50 space-y-3 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">{t.common.location}</span>
            <button
              type="button"
              onClick={requestBrowserLocation}
              disabled={isDetecting}
              className="inline-flex items-center gap-1 rounded-full bg-[#6ff2cd] px-3 py-1 text-[11px] font-semibold text-[#022a28] hover:brightness-95 disabled:opacity-50"
            >
              <Navigation className="w-3 h-3" />
              {isDetecting ? 'Detecting...' : 'Use Live GPS'}
            </button>
          </div>
          {gpsError && <p className="text-[11px] text-[#ffb454]">{gpsError}</p>}
          <form onSubmit={handleSave} className="space-y-2">
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="City / Area (e.g. Jaipur)"
              className="w-full rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3 py-1.5 text-xs text-white placeholder-[#7aa8a0] focus:border-[#6ff2cd] focus:outline-none"
            />
            <input
              type="text"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN Code (optional)"
              className="w-full rounded-xl border border-[#6ff2cd]/25 bg-[#021917] px-3 py-1.5 text-xs text-white placeholder-[#7aa8a0] focus:border-[#6ff2cd] focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-full border border-[#6ff2cd]/35 bg-[#07332f] py-1.5 text-xs font-semibold text-[#6ff2cd] hover:border-[#6ff2cd]"
            >
              {t.common.setManually}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function UserSessionControl() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  if (!user) {
    return (
      <Link
        to="/login"
        className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
      >
        {t.common.login}
      </Link>
    );
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs">
      <span className="hidden sm:inline font-medium text-slate-800 max-w-[140px] truncate">
        {user.name}
      </span>
      <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-teal-800">
        {user.role}
      </span>
      <button
        type="button"
        onClick={() => void handleLogout()}
        title="Sign out"
        className="text-slate-500 hover:text-red-600 transition-colors"
      >
        <LogOut className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
