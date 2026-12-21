import { Menu, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  EASE_SMOOTH,
  gsap,
  prefersReducedMotion,
  SmoothScrollProvider,
  useGSAP,
  useSmoothScroll,
} from '../../animations';
import { useI18n } from '../../i18n/I18nContext';
import { EmergencyBanner } from '../shared/EmergencyBanner';
import { LanguageToggle } from '../shared/HeaderControls';

function PublicLayoutInner({ isDarkShowcase }: { isDarkShowcase: boolean }) {
  const { t } = useI18n();
  const { scrollTo } = useSmoothScroll();
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useGSAP(
    () => {
      if (!isDarkShowcase || prefersReducedMotion()) return;
      gsap.to('#sr-scroll-prog', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          start: 0,
          end: 'max',
          scrub: 0.3,
        },
      });
    },
    { scope: headerRef, dependencies: [isDarkShowcase] }
  );

  useGSAP(
    () => {
      if (!isDarkShowcase || !footerRef.current || prefersReducedMotion()) return;
      gsap.from('.sr-footer-wordmark', {
        yPercent: 55,
        scale: 0.78,
        ease: 'none',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 82%',
          end: 'bottom bottom',
          scrub: 1,
        },
      });
      gsap.from('.sr-footer-col', {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 88%',
          once: true,
        },
      });
    },
    { scope: footerRef, dependencies: [isDarkShowcase] }
  );

  const navLinks = [
    { label: 'Journey', href: '/#journey', hash: '#journey' },
    { label: 'Costs', href: '/#cost', hash: '#cost' },
    { label: 'Report AI', href: '/#xray', hash: '#xray' },
    { label: 'Features', href: '/#care', hash: '#care' },
  ];

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    if (isDarkShowcase) {
      e.preventDefault();
      setMobileMenuOpen(false);
      scrollTo(hash);
    }
  };

  return (
    <div
      id="top"
      className={`min-h-screen flex flex-col ${
        isDarkShowcase ? 'bg-[#f2faf8] text-[#0b2b29]' : 'bg-canvas text-ink'
      }`}
    >
      {!isDarkShowcase && <EmergencyBanner />}

      <header
        ref={headerRef}
        className={`fixed top-0 left-0 right-0 z-40 transition-colors ${
          isDarkShowcase
            ? 'bg-[#022a28]/85 text-white backdrop-blur-md border-b border-[#6ff2cd]/15'
            : 'border-b border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-16 flex items-center gap-4 sm:gap-7">
          <Link
            to="/"
            className={`text-xl font-extrabold tracking-tight mr-auto flex items-center gap-2 ${
              isDarkShowcase ? 'text-white' : 'text-slate-900'
            }`}
          >
            <span className={isDarkShowcase ? 'text-[#6ff2cd]' : 'text-teal-600'}>♡</span>
            <span>{t.brand}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Primary">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchorClick(e, item.hash)}
                className={
                  isDarkShowcase
                    ? 'text-[#cde7e3] hover:text-[#6ff2cd]'
                    : 'text-slate-600 hover:text-teal-700'
                }
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <LanguageToggle variant={isDarkShowcase ? 'teal' : 'light'} />

            <Link
              to="/login"
              className={`hidden sm:inline-flex rounded-full border px-4 py-1.5 text-xs font-semibold ${
                isDarkShowcase
                  ? 'border-[#7aa8a0]/50 text-white hover:border-[#6ff2cd]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.common.login}
            </Link>

            <a
              href="tel:112"
              className="inline-flex items-center rounded-full bg-[#e5484d] border border-[#e5484d] px-4 py-1.5 text-xs font-semibold text-white hover:brightness-110 whitespace-nowrap"
            >
              Emergency 112
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center rounded-lg p-1.5"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {isDarkShowcase && (
          <div
            id="sr-scroll-prog"
            className="absolute left-0 bottom-0 h-[3px] w-full bg-[#6ff2cd] origin-left scale-x-0"
          />
        )}

        {mobileMenuOpen && (
          <div
            className={`md:hidden border-t px-5 py-4 space-y-2.5 text-sm ${
              isDarkShowcase
                ? 'border-white/10 bg-[#022a28] text-white'
                : 'border-slate-200 bg-white text-slate-800'
            }`}
          >
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchorClick(e, item.hash)}
                className="block py-1 font-medium"
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-block rounded-full border border-[#6ff2cd]/50 px-4 py-1.5 text-xs font-semibold text-[#6ff2cd]"
            >
              {t.common.login} / {t.common.register}
            </Link>
          </div>
        )}
      </header>

      <main className={`flex-1 ${!isDarkShowcase ? 'pt-16' : ''}`}>
        <Outlet />
      </main>

      <footer
        ref={footerRef}
        className={
          isDarkShowcase
            ? 'bg-[#022a28] text-white pt-16 pb-8 px-5 sm:px-8 overflow-hidden'
            : 'border-t border-slate-200 bg-white text-slate-600 pt-12 pb-8 px-5 sm:px-8'
        }
      >
        <div className="max-w-[1320px] mx-auto space-y-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-8">
            <div className="sr-footer-col lg:col-span-5 space-y-2">
              <h3 className={`text-xl font-extrabold ${isDarkShowcase ? 'text-white' : 'text-slate-900'}`}>
                <span className={isDarkShowcase ? 'text-[#6ff2cd]' : 'text-teal-600'}>♡</span> {t.brand}
              </h3>
              <p className={`text-sm max-w-sm ${isDarkShowcase ? 'text-[#9dbbb6]' : 'text-slate-600'}`}>
                Smart healthcare navigator and cost intelligence. Not a diagnostic tool.
              </p>
            </div>

            <div className="sr-footer-col lg:col-span-2 space-y-1.5 text-sm">
              <p className="font-bold mb-2">Explore</p>
              <a href="/#journey" onClick={(e) => handleAnchorClick(e, '#journey')} className="block opacity-85 hover:text-[#6ff2cd]">
                Journey
              </a>
              <a href="/#cost" onClick={(e) => handleAnchorClick(e, '#cost')} className="block opacity-85 hover:text-[#6ff2cd]">
                Costs
              </a>
              <a href="/#xray" onClick={(e) => handleAnchorClick(e, '#xray')} className="block opacity-85 hover:text-[#6ff2cd]">
                BillXray
              </a>
            </div>

            <div className="sr-footer-col lg:col-span-2 space-y-1.5 text-sm">
              <p className="font-bold mb-2">Features</p>
              <Link to="/app/assistance" className="block opacity-85 hover:text-[#6ff2cd]">
                Assistance
              </Link>
              <Link to="/app/vault" className="block opacity-85 hover:text-[#6ff2cd]">
                Vault
              </Link>
              <Link to="/app" className="block opacity-85 hover:text-[#6ff2cd]">
                Patient Portal
              </Link>
              <Link to="/provider" className="block opacity-85 hover:text-[#6ff2cd]">
                Provider Portal
              </Link>
            </div>

            <div className="sr-footer-col lg:col-span-3 space-y-1.5 text-sm">
              <p className="font-bold mb-2">Project</p>
              <a
                href="https://github.com/vibhav022/SehatRoute"
                target="_blank"
                rel="noopener noreferrer"
                className="block opacity-85 hover:text-[#6ff2cd]"
              >
                GitHub
              </a>
              <a href="/#top" onClick={(e) => handleAnchorClick(e, '#top')} className="block opacity-85 hover:text-[#6ff2cd]">
                Back to top
              </a>
              <a href="tel:112" className="block text-[#ffb454] hover:underline">
                Call 112
              </a>
            </div>
          </div>

          {isDarkShowcase && (
            <div className="sr-footer-wordmark text-[14vw] font-extrabold leading-[1.1] text-[#6ff2cd] text-center whitespace-nowrap select-none">
              SehatRoute
            </div>
          )}

          <p className="text-center text-xs opacity-75">
            HACKxCRAFT 2026 • Healthcare navigation &amp; cost intelligence — not a medical diagnostic tool.
          </p>
        </div>
      </footer>
    </div>
  );
}

export function PublicLayout() {
  const location = useLocation();
  const isDarkShowcase = location.pathname === '/';

  return (
    <SmoothScrollProvider enabled={isDarkShowcase}>
      <PublicLayoutInner isDarkShowcase={isDarkShowcase} />
    </SmoothScrollProvider>
  );
}
