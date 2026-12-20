import { EASE_SMOOTH, gsap, prefersReducedMotion, ScrollTrigger } from './gsapConfig';

/**
 * Hero entrance timeline: coordinates eyebrow, headline lines, accent clip,
 * description, CTAs, voice bar, photo reveal, SVG route, and floating pin.
 * Safe under prefers-reduced-motion and React StrictMode.
 */
export function animateHeroSequence(
  heroEl: HTMLElement | null,
  routePathEl: SVGPathElement | null
) {
  if (!heroEl || prefersReducedMotion()) return null;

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
        y: isMobile ? 10 : 18,
        opacity: 0,
        duration: 0.5,
        clearProps: 'transform,opacity',
      })
        .from(
          '.sr-hero-line',
          {
            y: isMobile ? 14 : 24,
            opacity: 0,
            duration: 0.62,
            stagger: 0.1,
            clearProps: 'transform,opacity',
          },
          '-=0.3'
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
          '-=0.32'
        )
        .from(
          '.sr-hero-voice',
          {
            y: isMobile ? 12 : 20,
            opacity: 0,
            duration: 0.55,
            clearProps: 'transform,opacity',
          },
          '-=0.25'
        );

      if (!isMobile) {
        tl.from(
          '#hero-photo-frame',
          {
            clipPath: 'inset(0% 0% 10% 0% round 24px)',
            opacity: 0,
            scale: 1.03,
            duration: 0.85,
            clearProps: 'clipPath,transform,opacity',
          },
          0.15
        );
      } else {
        tl.from(
          '#hero-photo-frame',
          {
            opacity: 0,
            y: 12,
            duration: 0.5,
            clearProps: 'transform,opacity',
          },
          0.15
        );
      }

      if (routePathEl) {
        const length = routePathEl.getTotalLength();
        gsap.set(routePathEl, { strokeDasharray: length, strokeDashoffset: length });
        tl.to(
          routePathEl,
          {
            strokeDashoffset: 0,
            duration: 1.1,
            ease: 'power2.out',
          },
          0.45
        );
      }

      tl.from(
        '.sr-hero-pin, .sr-hero-float',
        {
          scale: 0.9,
          opacity: 0,
          duration: 0.45,
          stagger: 0.1,
          clearProps: 'transform,opacity',
        },
        '-=0.6'
      );
    }
  );

  return mm;
}

export function animateHeroEntrance(targets: gsap.TweenTarget, delay = 0.05) {
  if (prefersReducedMotion()) return null;

  return gsap.from(targets, {
    y: 22,
    opacity: 0,
    duration: 0.72,
    stagger: 0.09,
    delay,
    ease: EASE_SMOOTH,
    clearProps: 'transform,opacity',
  });
}

export function animateScrollReveal(
  trigger: Element | string,
  targets: gsap.TweenTarget,
  yOffset = 24
) {
  if (prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 768px)',
      isMobile: '(max-width: 767px)',
    },
    (context) => {
      const isMobile = context.conditions?.isMobile ?? false;
      gsap.from(targets, {
        y: isMobile ? Math.min(12, yOffset) : yOffset,
        opacity: 0,
        duration: isMobile ? 0.42 : 0.65,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger,
          start: 'top 86%',
          once: true,
        },
      });
    }
  );
  return mm;
}

export function animateStaggerCards(trigger: Element | string, cards: gsap.TweenTarget) {
  if (prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 768px)',
      isMobile: '(max-width: 767px)',
    },
    (context) => {
      const isMobile = context.conditions?.isMobile ?? false;
      gsap.from(cards, {
        y: isMobile ? 12 : 24,
        opacity: 0,
        duration: isMobile ? 0.4 : 0.6,
        stagger: isMobile ? 0.06 : 0.09,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger,
          start: 'top 85%',
          once: true,
        },
      });
    }
  );
  return mm;
}

export function animateSvgRouteLine(
  pathEl: SVGPathElement | null,
  trigger?: Element | string
) {
  if (!pathEl || prefersReducedMotion()) return null;
  const length = pathEl.getTotalLength();
  gsap.set(pathEl, {
    strokeDasharray: length,
    strokeDashoffset: length,
  });

  return gsap.to(pathEl, {
    strokeDashoffset: 0,
    duration: 1.2,
    ease: 'power2.out',
    scrollTrigger: trigger
      ? {
          trigger,
          start: 'top 82%',
          once: true,
        }
      : undefined,
  });
}

export function animateImageReveal(trigger: Element | string, imgTarget: gsap.TweenTarget) {
  if (prefersReducedMotion()) return null;

  return gsap.from(imgTarget, {
    scale: 1.05,
    opacity: 0,
    duration: 0.8,
    ease: EASE_SMOOTH,
    clearProps: 'transform,opacity',
    scrollTrigger: {
      trigger,
      start: 'top 85%',
      once: true,
    },
  });
}

/**
 * Subtle 3D perspective entrance for the smartphone showcase frame on desktop,
 * falling back to light y-translate on mobile.
 */
export function animatePhone3DEntrance(trigger: Element | string, target: gsap.TweenTarget) {
  if (prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 768px)',
      isMobile: '(max-width: 767px)',
    },
    (context) => {
      const isMobile = context.conditions?.isMobile ?? false;
      gsap.from(target, {
        y: isMobile ? 14 : 28,
        rotateY: isMobile ? 0 : -10,
        transformPerspective: 900,
        opacity: 0,
        duration: isMobile ? 0.45 : 0.78,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger,
          start: 'top 84%',
          once: true,
        },
      });
    }
  );
  return mm;
}

/**
 * Gentle GPU-only pulse for the final HeartPulse badge; disabled on reduced-motion.
 */
export function animateSubtlePulse(target: gsap.TweenTarget) {
  if (prefersReducedMotion()) return null;

  return gsap.to(target, {
    scale: 1.04,
    duration: 2.2,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });
}

export function refreshScrollTriggerSafe() {
  ScrollTrigger.refresh();
}
