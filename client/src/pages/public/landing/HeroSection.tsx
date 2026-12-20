import { ArrowRight, AudioLines, Mic } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  EASE_SMOOTH,
  gsap,
  prefersReducedMotion,
  useGSAP,
  useSmoothScroll,
} from '../../../animations';
import { ShowcaseButton } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

const QUICK_CHIP_ROUTES = ['/app/discover', '/app/costs', '/app/consults', '/app/assistance'];

export function HeroSection() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { scrollTo } = useSmoothScroll();
  const heroRef = useRef<HTMLElement>(null);
  const [promptInput, setPromptInput] = useState('');

  useGSAP(
    () => {
      if (!heroRef.current || prefersReducedMotion()) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          isDesktop: '(min-width: 768px)',
          isMobile: '(max-width: 767px)',
        },
        (context) => {
          const isMobile = context.conditions?.isMobile ?? false;
          const tl = gsap.timeline({ defaults: { ease: EASE_SMOOTH } });

          tl.from('.sr-hero-eyebrow', {
            y: isMobile ? 10 : 14,
            opacity: 0,
            duration: 0.45,
            clearProps: 'transform,opacity',
          })
            .from(
              '.sr-hero-line',
              {
                yPercent: 110,
                opacity: 0,
                duration: 0.72,
                stagger: 0.1,
                clearProps: 'transform,opacity',
              },
              '-=0.25'
            )
            .from(
              '.sr-hero-desc',
              {
                y: 14,
                opacity: 0,
                duration: 0.5,
                clearProps: 'transform,opacity',
              },
              '-=0.35'
            )
            .from(
              '.sr-hero-cta',
              {
                y: 12,
                opacity: 0,
                duration: 0.45,
                stagger: 0.08,
                clearProps: 'transform,opacity',
              },
              '-=0.3'
            )
            .from(
              '.sr-hero-voice',
              {
                y: 14,
                opacity: 0,
                duration: 0.45,
                clearProps: 'transform,opacity',
              },
              '-=0.25'
            )
            .from(
              '.sr-hero-chip',
              {
                y: 10,
                opacity: 0,
                duration: 0.35,
                stagger: 0.05,
                clearProps: 'transform,opacity',
              },
              '-=0.22'
            );

          if (!isMobile) {
            tl.from(
              '.sr-hero-photo-wrap',
              {
                clipPath: 'inset(0% 0% 10% 0% round 16px)',
                scale: 1.04,
                opacity: 0,
                duration: 0.9,
                clearProps: 'clipPath,transform,opacity',
              },
              0.12
            );

            gsap.to('.sr-hero-photo', {
              yPercent: -6,
              ease: 'none',
              scrollTrigger: {
                trigger: heroRef.current,
                start: 'top top',
                end: 'bottom top',
                scrub: 1.1,
              },
            });
          } else {
            tl.from(
              '.sr-hero-photo-wrap',
              {
                opacity: 0,
                duration: 0.6,
                clearProps: 'opacity',
              },
              0.15
            );
          }

          tl.from(
            '.sr-hero-scroll',
            {
              opacity: 0,
              duration: 0.4,
              clearProps: 'opacity',
            },
            '-=0.2'
          );
        }
      );

      return () => mm.revert();
    },
    { scope: heroRef }
  );

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = promptInput.trim();
    navigate(q ? `/app?q=${encodeURIComponent(q)}` : '/app');
  };

  return (
    <section
      ref={heroRef}
      className="relative overflow-hidden bg-showcase-bgDeep pt-20 pb-16 sm:pt-24 sm:pb-20 lg:pt-28 lg:pb-24 min-h-[calc(100vh-72px)] flex flex-col justify-between"
    >
      {/* Right-aligned Hero Photography: completely unobstructed & natural */}
      <div className="sr-hero-photo-wrap pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[58%]">
        <img
          src="/images/hero-care.jpg"
          alt="Indian woman using smartphone for healthcare navigation"
          className="sr-hero-photo h-full w-full object-cover object-[58%_18%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-showcase-bgDeep via-showcase-bgDeep/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-showcase-bgDeep to-transparent"
        />
      </div>

      {/* Subtle Ambient Green Radial Glow */}
      <div
        className="pointer-events-none absolute top-16 right-1/4 h-80 w-80 rounded-full bg-showcase-emeraldGlow blur-3xl opacity-45"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-[1240px] mx-auto w-full px-5 sm:px-8 my-auto">
        <div className="max-w-2xl space-y-7 sm:space-y-8">
          <div className="sr-hero-eyebrow inline-flex items-center rounded-full border border-showcase-borderStrong bg-showcase-card/85 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-showcase-textSecondary backdrop-blur-md">
            {t.landing.heroEyebrow}
          </div>

          <div className="space-y-1">
            <div className="overflow-hidden">
              <h1 className="sr-hero-line text-5xl sm:text-6xl lg:text-[74px] font-bold tracking-tight text-showcase-textPrimary leading-[1.02]">
                {t.landing.heroHeadlinePrefix}
              </h1>
            </div>
            <div className="overflow-hidden">
              <p className="sr-hero-line text-5xl sm:text-6xl lg:text-[74px] font-bold tracking-tight text-showcase-accent leading-[1.04]">
                {t.landing.heroHeadlineAccent}
              </p>
            </div>
          </div>

          <p className="sr-hero-desc text-base sm:text-lg text-showcase-textSecondary max-w-xl leading-relaxed">
            {t.landing.heroDesc}
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <span className="sr-hero-cta">
              <ShowcaseButton to="/app" variant="primary" size="lg">
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Start with Voice</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </ShowcaseButton>
            </span>
            <span className="sr-hero-cta">
              <ShowcaseButton to="/app/discover" variant="secondary" size="lg">
                <span>{t.landing.ctaExplore}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </ShowcaseButton>
            </span>
          </div>

          {/* Voice / Text Prompt Bar + Quick Chips */}
          <div className="space-y-3 pt-2 max-w-xl">
            <form
              onSubmit={handlePromptSubmit}
              className="sr-hero-voice flex items-center gap-2.5 rounded-full border border-showcase-borderStrong bg-showcase-card/85 pl-5 pr-2 py-2 backdrop-blur-md shadow-glass"
            >
              <AudioLines className="w-5 h-5 text-showcase-accent shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder={t.landing.voicePromptPlaceholder}
                aria-label={t.landing.voicePromptPlaceholder}
                className="w-full bg-transparent text-sm sm:text-base text-showcase-textPrimary placeholder:text-showcase-textMuted focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Open Care Copilot"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-showcase-accent text-showcase-bgDeep shadow-glow hover:bg-[#c8ea3c]"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {t.landing.voiceChips.map((chip, idx) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => navigate(QUICK_CHIP_ROUTES[idx] ?? '/app')}
                  className="sr-hero-chip rounded-full border border-showcase-border bg-showcase-card/75 px-3 py-1.5 text-xs font-medium text-showcase-textSecondary hover:border-showcase-borderStrong hover:text-showcase-textPrimary"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Cue */}
      <div className="sr-hero-scroll relative z-10 mt-10 flex justify-center">
        <button
          type="button"
          onClick={() => scrollTo('#features')}
          className="inline-flex items-center gap-2 text-xs font-medium text-showcase-textSecondary hover:text-showcase-accent"
        >
          <span className="inline-flex h-5 w-3.5 items-start justify-center rounded-full border border-showcase-textMuted p-0.5">
            <span className="h-1.5 w-0.5 rounded-full bg-showcase-accent" />
          </span>
          <span>{t.landing.scrollCue}</span>
        </button>
      </div>
    </section>
  );
}
