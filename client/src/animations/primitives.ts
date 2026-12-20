import { EASE_SMOOTH, gsap, prefersReducedMotion } from './gsapConfig';

/**
 * A. Hero text reveal — overflow-hidden mask with yPercent line reveals,
 * staggered descriptions, and CTA entrance scoped via gsap.context().
 */
export function createHeroTextReveal(
  scopeEl: HTMLElement | null,
  selectors: {
    lines?: string;
    description?: string;
    ctas?: string;
  } = {}
) {
  if (!scopeEl || prefersReducedMotion()) return null;

  const {
    lines = '.sr-hero-line',
    description = '.sr-hero-desc',
    ctas = '.sr-hero-cta',
  } = selectors;

  return gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: EASE_SMOOTH } });
    tl.from(lines, {
      yPercent: 110,
      opacity: 0,
      duration: 0.72,
      stagger: 0.1,
      clearProps: 'transform,opacity',
    })
      .from(
        description,
        {
          y: 16,
          opacity: 0,
          duration: 0.55,
          clearProps: 'transform,opacity',
        },
        '-=0.35'
      )
      .from(
        ctas,
        {
          y: 14,
          opacity: 0,
          duration: 0.48,
          stagger: 0.08,
          clearProps: 'transform,opacity',
        },
        '-=0.3'
      );
  }, scopeEl);
}

/**
 * B. Scroll reveal — once-only section heading / staggered cards / image mask reveal.
 */
export function createScrollMaskReveal(
  scopeEl: HTMLElement | null,
  targetSelector: string
) {
  if (!scopeEl || prefersReducedMotion()) return null;

  return gsap.context(() => {
    gsap.from(targetSelector, {
      clipPath: 'inset(0% 0% 14% 0% round 24px)',
      opacity: 0,
      duration: 0.85,
      ease: EASE_SMOOTH,
      clearProps: 'clipPath,opacity',
      scrollTrigger: {
        trigger: scopeEl,
        start: 'top 84%',
        once: true,
      },
    });
  }, scopeEl);
}

/**
 * C. Image parallax — scroll-scrubbed scale and yPercent movement, lighter on mobile.
 */
export function createImageParallax(
  scopeEl: HTMLElement | null,
  imgSelector: string,
  desktopYPercent = -8
) {
  if (!scopeEl || prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 768px)',
      isMobile: '(max-width: 767px)',
    },
    (context) => {
      const isMobile = context.conditions?.isMobile ?? false;
      gsap.fromTo(
        imgSelector,
        { scale: isMobile ? 1.02 : 1.06, yPercent: 0 },
        {
          scale: 1,
          yPercent: isMobile ? desktopYPercent * 0.35 : desktopYPercent,
          ease: 'none',
          scrollTrigger: {
            trigger: scopeEl,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.1,
          },
        }
      );
    },
    scopeEl
  );

  return mm;
}

/**
 * D. SVG route drawing — computes getTotalLength(), animates strokeDashoffset,
 * and synchronizes a lead SVG marker using getPointAtLength().
 */
export function createSvgRouteDraw(
  pathEl: SVGPathElement | null,
  markerEl: SVGGraphicsElement | null,
  triggerEl: Element | string,
  scrub = false
) {
  if (!pathEl || prefersReducedMotion()) return null;

  const length = pathEl.getTotalLength();
  gsap.set(pathEl, {
    strokeDasharray: length,
    strokeDashoffset: length,
  });

  if (markerEl && length > 0) {
    const startPt = pathEl.getPointAtLength(0);
    gsap.set(markerEl, { attr: { cx: startPt.x, cy: startPt.y } });
  }

  const progressObj = { t: 0 };
  return gsap.to(progressObj, {
    t: 1,
    duration: scrub ? 1 : 1.3,
    ease: scrub ? 'none' : 'power2.out',
    onUpdate: () => {
      const drawn = length * progressObj.t;
      pathEl.style.strokeDashoffset = String(length - drawn);
      if (markerEl && length > 0) {
        const pt = pathEl.getPointAtLength(drawn);
        markerEl.setAttribute('cx', pt.x.toFixed(2));
        markerEl.setAttribute('cy', pt.y.toFixed(2));
      }
    },
    scrollTrigger: {
      trigger: triggerEl,
      start: 'top 82%',
      ...(scrub ? { end: 'bottom 45%', scrub: 0.8 } : { once: true }),
    },
  });
}

/**
 * E. Scanning effect — clip-path reveal + animated scan beam + staggered validation badges.
 */
export function createScanEffect(
  scopeEl: HTMLElement | null,
  selectors: {
    scanLine?: string;
    resultPanel?: string;
    badges?: string;
  } = {}
) {
  if (!scopeEl || prefersReducedMotion()) return null;

  const {
    scanLine = '.sr-scan-line',
    resultPanel = '.sr-scan-panel',
    badges = '.sr-scan-badge',
  } = selectors;

  return gsap.context(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: scopeEl,
        start: 'top 80%',
        once: true,
      },
    });

    tl.fromTo(
      scanLine,
      { yPercent: 0, opacity: 0 },
      { yPercent: 320, opacity: 0.9, duration: 1.05, ease: 'power1.inOut' }
    )
      .to(scanLine, { opacity: 0, duration: 0.25 })
      .from(
        resultPanel,
        {
          clipPath: 'inset(0% 0% 100% 0%)',
          opacity: 0,
          duration: 0.6,
          ease: EASE_SMOOTH,
          clearProps: 'clipPath,opacity',
        },
        '-=0.5'
      )
      .from(
        badges,
        {
          y: 10,
          opacity: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: EASE_SMOOTH,
          clearProps: 'transform,opacity',
        },
        '-=0.25'
      );
  }, scopeEl);
}

/**
 * F. Waveform — GPU-friendly scaleY yoyo pulse with reduced-motion fallback.
 */
export function createWaveformAnimation(
  scopeEl: HTMLElement | null,
  barSelector = '.sr-wave-bar'
) {
  if (!scopeEl || prefersReducedMotion()) return null;

  return gsap.context(() => {
    gsap.to(barSelector, {
      scaleY: 1.65,
      transformOrigin: 'center center',
      duration: 0.55,
      stagger: {
        each: 0.08,
        repeat: -1,
        yoyo: true,
      },
      ease: 'sine.inOut',
    });
  }, scopeEl);
}

/**
 * G. Pinned storytelling — desktop-only ScrollTrigger pin + scrub timeline
 * with word highlight progression and SVG connector progression.
 */
export function createPinnedStory(
  scopeEl: HTMLElement | null,
  selectors: {
    pinTarget: string;
    words?: string;
    connectorPath?: SVGPathElement | null;
  }
) {
  if (!scopeEl || prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 1024px)',
      isMobile: '(max-width: 1023px)',
    },
    (context) => {
      const isDesktop = context.conditions?.isDesktop ?? false;
      if (!isDesktop) return;

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: scopeEl,
          pin: selectors.pinTarget,
          start: 'top 12%',
          end: '+=120%',
          scrub: 0.9,
        },
      });

      if (selectors.words) {
        tl.to(selectors.words, {
          color: '#D5F64A',
          stagger: 0.15,
          duration: 0.4,
        });
      }

      if (selectors.connectorPath) {
        const len = selectors.connectorPath.getTotalLength();
        gsap.set(selectors.connectorPath, {
          strokeDasharray: len,
          strokeDashoffset: len,
        });
        tl.to(
          selectors.connectorPath,
          {
            strokeDashoffset: 0,
            duration: 1,
            ease: 'none',
          },
          0
        );
      }
    },
    scopeEl
  );

  return mm;
}
