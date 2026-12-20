import { ArrowRight, ArrowUp, Menu, X } from 'lucide-react';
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
import { BrandLogo, ShowcaseButton } from '../showcase';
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
      gsap.from('.sr-nav-item', {
        y: -6,
        opacity: 0,
        duration: 0.4,
        stagger: 0.04,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
      });
    },
    { scope: headerRef, dependencies: [isDarkShowcase] }
  );

  useGSAP(
    () => {
      if (!isDarkShowcase || !footerRef.current || prefersReducedMotion()) return;
      gsap.from('.sr-footer-col', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 88%',
          once: true,
        },
      });
      gsap.from('.sr-footer-bottom', {
        y: 10,
        opacity: 0,
        duration: 0.45,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 85%',
          once: true,
        },
      });
      gsap.from('.sr-footer-wordmark', {
        yPercent: 24,
        opacity: 0,
        duration: 0.85,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.sr-footer-wordmark',
          start: 'top 95%',
          once: true,
        },
      });
    },
    { scope: footerRef, dependencies: [isDarkShowcase] }
  );

  const navLinks = [
    { label: t.landing.navHome, href: '/#top', hash: '#top' },
    { label: t.landing.navFeatures, href: '/#features', hash: '#features' },
    { label: t.landing.navHowItWorks, href: '/#how-it-works', hash: '#how-it-works' },
    { label: t.landing.navAbout, href: '/#about', hash: '#about' },
    { label: t.landing.navFaq, href: '/#clarity-strip', hash: '#clarity-strip' },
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
        isDarkShowcase ? 'sr-dark-theme bg-showcase-bg text-showcase-textPrimary' : 'bg-canvas text-ink'
      }`}
    >
      {!isDarkShowcase && <EmergencyBanner />}

      <header
        ref={headerRef}
        className={`sticky top-0 z-40 border-b ${
          isDarkShowcase
            ? 'border-showcase-border bg-showcase-bgDeep'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between md:grid md:grid-cols-[190px_minmax(0,1fr)_auto] lg:grid-cols-[220px_minmax(0,1fr)_310px] md:items-center gap-4">
          {/* LEFT: Brand Logo */}
          <div className="sr-nav-item shrink-0">
            <BrandLogo variant={isDarkShowcase ? 'dark' : 'light'} label={t.brand} />
          </div>

          {/* CENTRE: Desktop Navigation */}
          <nav
            className="hidden md:flex items-center justify-center gap-5 lg:gap-8 text-sm font-medium whitespace-nowrap"
            aria-label="Primary"
          >
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchorClick(e, item.hash)}
                className={`sr-nav-item whitespace-nowrap transition-colors duration-150 ${
                  isDarkShowcase
                    ? 'text-showcase-textSecondary hover:text-showcase-textPrimary'
                    : 'text-slate-600 hover:text-teal-700'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* RIGHT: Language + Sign In + Get Started / Mobile Toggle */}
          <div className="flex items-center justify-end gap-2.5 lg:gap-3 shrink-0 md:justify-self-end whitespace-nowrap">
            <span className="sr-nav-item">
              <LanguageToggle variant={isDarkShowcase ? 'dark' : 'light'} />
            </span>

            <Link
              to="/login"
              className={`sr-nav-item hidden sm:inline-flex items-center justify-center rounded-full border px-3.5 py-1.5 text-xs lg:text-sm font-medium whitespace-nowrap ${
                isDarkShowcase
                  ? 'border-showcase-border bg-transparent text-showcase-textPrimary hover:border-showcase-borderStrong'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.common.login}
            </Link>

            {isDarkShowcase ? (
              <span className="sr-nav-item hidden sm:inline-flex">
                <ShowcaseButton to="/app" variant="primary" size="sm" className="!px-4 !py-2 text-xs lg:text-sm whitespace-nowrap">
                  <span>{t.landing.getStarted}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </ShowcaseButton>
              </span>
            ) : (
              <Link
                to="/app"
                className="hidden sm:inline-flex rounded-full bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700 shadow-sm whitespace-nowrap"
              >
                {t.landing.getStarted}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`md:hidden inline-flex items-center justify-center rounded-lg p-2 ${
                isDarkShowcase
                  ? 'text-showcase-textPrimary hover:bg-white/10'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className={`md:hidden border-t ${
              isDarkShowcase
                ? 'border-showcase-border bg-showcase-bgSecondary'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="max-w-[1240px] mx-auto px-5 py-4 space-y-3 text-sm">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.hash)}
                  className={`block py-1 font-medium ${
                    isDarkShowcase ? 'text-showcase-textPrimary' : 'text-slate-700'
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-2 flex items-center gap-3 border-t border-showcase-border/60">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-full border px-4 py-2 text-xs font-medium ${
                    isDarkShowcase
                      ? 'border-showcase-border text-showcase-textPrimary'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {t.common.login}
                </Link>
                <Link
                  to="/app"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold ${
                    isDarkShowcase
                      ? 'bg-showcase-accent text-showcase-bgDeep'
                      : 'bg-teal-600 text-white'
                  }`}
                >
                  {t.landing.getStarted}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer
        ref={footerRef}
        className={`relative overflow-hidden border-t pt-16 pb-10 ${
          isDarkShowcase
            ? 'border-showcase-border bg-showcase-bgDeep text-showcase-textSecondary'
            : 'border-slate-200 bg-white text-slate-600'
        }`}
      >
        {isDarkShowcase && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-[620px] rounded-full bg-showcase-emeraldGlow blur-3xl opacity-35"
          />
        )}

        <div className="relative z-10 max-w-[1240px] mx-auto px-5 sm:px-8 space-y-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-10 items-start">
            <div className="sr-footer-col lg:col-span-4 space-y-3.5">
              <BrandLogo variant={isDarkShowcase ? 'dark' : 'light'} label={t.brand} size="md" />
              <p className="text-sm font-medium text-showcase-textPrimary">
                Your Health. Our Route.
              </p>
              <p className="text-xs leading-relaxed text-showcase-textSecondary max-w-xs">
                {t.tagline}
              </p>
            </div>

            <div className="sr-footer-col lg:col-span-2 space-y-3 text-xs">
              <p className={`font-semibold uppercase tracking-wider ${isDarkShowcase ? 'text-showcase-textPrimary' : 'text-slate-900'}`}>
                Platform
              </p>
              <ul className="space-y-2">
                <li>
                  <a href="/#top" onClick={(e) => handleAnchorClick(e, '#top')} className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    {t.landing.navHome}
                  </a>
                </li>
                <li>
                  <a href="/#features" onClick={(e) => handleAnchorClick(e, '#features')} className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    {t.landing.navFeatures}
                  </a>
                </li>
                <li>
                  <Link to="/app/discover" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Discover
                  </Link>
                </li>
                <li>
                  <Link to="/app/costs" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Costs
                  </Link>
                </li>
              </ul>
            </div>

            <div className="sr-footer-col lg:col-span-2 space-y-3 text-xs">
              <p className={`font-semibold uppercase tracking-wider ${isDarkShowcase ? 'text-showcase-textPrimary' : 'text-slate-900'}`}>
                Portals
              </p>
              <ul className="space-y-2">
                <li>
                  <Link to="/app" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Patient
                  </Link>
                </li>
                <li>
                  <Link to="/provider" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Provider
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Admin
                  </Link>
                </li>
              </ul>
            </div>

            <div className="sr-footer-col lg:col-span-2 space-y-3 text-xs">
              <p className={`font-semibold uppercase tracking-wider ${isDarkShowcase ? 'text-showcase-textPrimary' : 'text-slate-900'}`}>
                Support
              </p>
              <ul className="space-y-2">
                <li>
                  <Link to="/app/assistance" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Help
                  </Link>
                </li>
                <li>
                  <Link to="/privacy-consent" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link to="/privacy-consent" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Terms
                  </Link>
                </li>
                <li>
                  <Link to="/login" className={isDarkShowcase ? 'hover:text-showcase-accent' : 'hover:text-teal-700'}>
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div className="sr-footer-col lg:col-span-2 flex lg:justify-end">
              <button
                type="button"
                aria-label={t.landing.backToTop}
                onClick={() => scrollTo('#top')}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium ${
                  isDarkShowcase
                    ? 'border-showcase-border bg-showcase-card text-showcase-textPrimary hover:border-showcase-borderStrong'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{t.landing.backToTop}</span>
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {isDarkShowcase && (
            <div className="border-t border-showcase-border/70 pt-8 pb-2 overflow-hidden select-none">
              <p
                aria-hidden="true"
                className="sr-footer-wordmark text-center text-[15vw] sm:text-[13vw] lg:text-[11.2rem] xl:text-[12.5rem] font-black tracking-[-0.04em] leading-[0.86] bg-gradient-to-b from-showcase-textPrimary/30 via-showcase-accent/20 to-showcase-textPrimary/5 bg-clip-text text-transparent"
              >
                SehatRoute
              </p>
            </div>
          )}

          <div className="sr-footer-bottom flex flex-wrap items-center justify-between gap-4 border-t border-showcase-border/70 pt-5 text-[11px]">
            <p>© {new Date().getFullYear()} {t.brand}. All rights reserved.</p>
            <p>{t.nonDiagnosticShort}</p>
          </div>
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
