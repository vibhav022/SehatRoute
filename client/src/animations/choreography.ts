import { EASE_SMOOTH, gsap, prefersReducedMotion } from './gsapConfig';

/**
 * Phase 2 — Hero Choreography Timeline + Ambient Parallax
 */
export function animateHeroChoreography(
  heroEl: HTMLElement | null,
  routePathEl: SVGPathElement | null,
  markerEl: SVGCircleElement | null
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
        y: isMobile ? 10 : 16,
        opacity: 0,
        duration: 0.5,
        clearProps: 'transform,opacity',
      })
        .from(
          '.sr-hero-line',
          {
            yPercent: 110,
            opacity: 0,
            duration: 0.72,
            stagger: 0.11,
            clearProps: 'transform,opacity',
          },
          '-=0.3'
        )
        .from(
          '.sr-hero-desc',
          {
            y: 16,
            opacity: 0,
            duration: 0.55,
            clearProps: 'transform,opacity',
          },
          '-=0.38'
        )
        .from(
          '.sr-hero-cta',
          {
            y: 14,
            opacity: 0,
            duration: 0.45,
            stagger: 0.08,
            clearProps: 'transform,opacity',
          },
          '-=0.32'
        );

      if (!isMobile) {
        tl.from(
          '.sr-hero-photo-wrap',
          {
            clipPath: 'inset(0% 0% 12% 0% round 24px)',
            scale: 1.04,
            opacity: 0,
            duration: 0.9,
            clearProps: 'clipPath,transform,opacity',
          },
          0.12
        );
      } else {
        tl.from(
          '.sr-hero-photo-wrap',
          {
            y: 14,
            opacity: 0,
            duration: 0.55,
            clearProps: 'transform,opacity',
          },
          0.15
        );
      }

      tl.from(
        '.sr-hero-card',
        {
          y: 16,
          opacity: 0,
          duration: 0.5,
          stagger: 0.12,
          clearProps: 'transform,opacity',
        },
        0.45
      );

      if (routePathEl) {
        const len = routePathEl.getTotalLength();
        gsap.set(routePathEl, { strokeDasharray: len, strokeDashoffset: len });
        if (markerEl && len > 0) {
          const p0 = routePathEl.getPointAtLength(0);
          markerEl.setAttribute('cx', p0.x.toFixed(2));
          markerEl.setAttribute('cy', p0.y.toFixed(2));
        }
        const proxy = { t: 0 };
        tl.to(
          proxy,
          {
            t: 1,
            duration: 1.15,
            ease: 'power2.out',
            onUpdate: () => {
              const d = len * proxy.t;
              routePathEl.style.strokeDashoffset = String(len - d);
              if (markerEl && len > 0) {
                const pt = routePathEl.getPointAtLength(d);
                markerEl.setAttribute('cx', pt.x.toFixed(2));
                markerEl.setAttribute('cy', pt.y.toFixed(2));
              }
            },
          },
          0.55
        );
      }

      if (!isMobile) {
        gsap.to('.sr-hero-parallax-img', {
          yPercent: -6,
          scale: 1.03,
          ease: 'none',
          scrollTrigger: {
            trigger: heroEl,
            start: 'top top',
            end: 'bottom top',
            scrub: 1.1,
          },
        });
      }
    },
    heroEl
  );

  return mm;
}

/**
 * Phase 3 — Pinned Care Journey Story (DISCOVER -> COMPARE -> PLAN)
 * Desktop: Pinned (+=185%, scrub 0.65, anticipatePin 1) with SVG getPointAtLength marker.
 * Mobile/Tablet: Natural scrolling with staggered stage reveal.
 */
export function animatePinnedCareJourney(
  sectionEl: HTMLElement | null,
  lineEl: SVGPathElement | null,
  markerEl: SVGCircleElement | null
) {
  if (!sectionEl || prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 1024px)',
      isMobile: '(max-width: 1023px)',
    },
    (context) => {
      const isDesktop = context.conditions?.isDesktop ?? false;

      if (!isDesktop) {
        gsap.from('.sr-journey-card', {
          y: 18,
          opacity: 0,
          duration: 0.5,
          stagger: 0.1,
          ease: EASE_SMOOTH,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top 84%',
            once: true,
          },
        });
        return;
      }

      const len = lineEl ? lineEl.getTotalLength() : 0;
      if (lineEl) {
        gsap.set(lineEl, { strokeDasharray: len, strokeDashoffset: len });
      }
      if (markerEl && lineEl && len > 0) {
        const p0 = lineEl.getPointAtLength(0);
        markerEl.setAttribute('cx', p0.x.toFixed(2));
        markerEl.setAttribute('cy', p0.y.toFixed(2));
      }

      const words = gsap.utils.toArray<HTMLElement>('.sr-journey-word', sectionEl);
      const cards = gsap.utils.toArray<HTMLElement>('.sr-journey-card', sectionEl);
      const nodes = gsap.utils.toArray<HTMLElement>('.sr-journey-node', sectionEl);

      const proxy = { progress: 0 };
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top top',
          end: '+=185%',
          pin: true,
          scrub: 0.65,
          anticipatePin: 1,
        },
      });

      tl.to(proxy, {
        progress: 1,
        duration: 1,
        ease: 'none',
        onUpdate: () => {
          const p = proxy.progress;
          if (lineEl && len > 0) {
            const drawn = len * p;
            lineEl.style.strokeDashoffset = String(len - drawn);
            if (markerEl) {
              const pt = lineEl.getPointAtLength(drawn);
              markerEl.setAttribute('cx', pt.x.toFixed(2));
              markerEl.setAttribute('cy', pt.y.toFixed(2));
            }
          }

          const activeIdx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
          words.forEach((w, idx) => {
            w.style.color = idx === activeIdx ? '#D5F64A' : 'rgba(163, 172, 165, 0.38)';
          });
          nodes.forEach((n, idx) => {
            n.style.borderColor = idx <= activeIdx ? '#D5F64A' : '#303C32';
            n.style.transform = idx === activeIdx ? 'scale(1.15)' : 'scale(1)';
          });
          cards.forEach((c, idx) => {
            c.style.opacity = idx === activeIdx ? '1' : '0.62';
            c.style.borderColor =
              idx === activeIdx ? 'rgba(213, 246, 74, 0.5)' : '#303C32';
          });
        },
      });
    },
    sectionEl
  );

  return mm;
}

/**
 * Phase 4 — Location Verification Section (Parallax + Pin Pop + Ring Pulse)
 */
export function animateLocationSection(sectionEl: HTMLElement | null) {
  if (!sectionEl || prefersReducedMotion()) return null;

  return gsap.context(() => {
    gsap.fromTo(
      '.sr-loc-parallax',
      { scale: 1.12, yPercent: 0 },
      {
        scale: 1,
        yPercent: -6,
        ease: 'none',
        scrollTrigger: {
          trigger: '.sr-loc-media',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
        },
      }
    );

    gsap.from('.sr-loc-pin', {
      scale: 0.6,
      opacity: 0,
      duration: 0.55,
      ease: 'back.out(1.4)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.sr-loc-media',
        start: 'top 80%',
        once: true,
      },
    });

    gsap.to('.sr-loc-ring', {
      scale: 1.85,
      opacity: 0,
      duration: 1.8,
      repeat: -1,
      ease: 'power1.out',
    });

    gsap.from('.sr-loc-card', {
      y: 20,
      opacity: 0,
      duration: 0.6,
      ease: EASE_SMOOTH,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.sr-loc-media',
        start: 'top 78%',
        once: true,
      },
    });
  }, sectionEl);
}

/**
 * Phase 5 — BillXray Scanning Sequence (Once-Only ScrollTrigger)
 */
export function animateBillXrayScan(sectionEl: HTMLElement | null) {
  if (!sectionEl || prefersReducedMotion()) return null;

  return gsap.context(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: sectionEl,
        start: 'top 78%',
        once: true,
      },
    });

    tl.from('.sr-bill-photo', {
      clipPath: 'inset(0% 0% 16% 0% round 24px)',
      opacity: 0,
      duration: 0.75,
      ease: EASE_SMOOTH,
      clearProps: 'clipPath,opacity',
    })
      .from(
        '.sr-bill-bracket',
        {
          scale: 0.8,
          opacity: 0,
          duration: 0.35,
          stagger: 0.05,
          clearProps: 'transform,opacity',
        },
        '-=0.35'
      )
      .fromTo(
        '.sr-scan-line',
        { yPercent: 0, opacity: 0 },
        { yPercent: 340, opacity: 0.95, duration: 1.05, ease: 'power1.inOut' }
      )
      .to('.sr-scan-line', { opacity: 0, duration: 0.25 })
      .from(
        '.sr-scan-panel',
        {
          x: 24,
          opacity: 0,
          duration: 0.6,
          ease: EASE_SMOOTH,
          clearProps: 'transform,opacity',
        },
        '-=0.55'
      )
      .from(
        '.sr-scan-badge',
        {
          y: 10,
          opacity: 0,
          duration: 0.38,
          stagger: 0.08,
          ease: EASE_SMOOTH,
          clearProps: 'transform,opacity',
        },
        '-=0.25'
      )
      .to(
        '.sr-scan-panel',
        {
          borderColor: 'rgba(213, 246, 74, 0.45)',
          duration: 0.45,
        },
        '-=0.15'
      );
  }, sectionEl);
}

/**
 * Phase 6 — Voice Assistant Photo Clip + Waveform Stagger & Yoyo Pulse
 */
export function animateVoiceSection(sectionEl: HTMLElement | null) {
  if (!sectionEl || prefersReducedMotion()) return null;

  return gsap.context(() => {
    gsap.from('.sr-voice-photo', {
      clipPath: 'inset(0% 0% 14% 0% round 24px)',
      opacity: 0,
      duration: 0.8,
      ease: EASE_SMOOTH,
      clearProps: 'clipPath,opacity',
      scrollTrigger: {
        trigger: sectionEl,
        start: 'top 80%',
        once: true,
      },
    });

    gsap.from('.sr-wave-bar', {
      scaleY: 0.3,
      opacity: 0,
      duration: 0.45,
      stagger: 0.04,
      ease: EASE_SMOOTH,
      clearProps: 'opacity',
      scrollTrigger: {
        trigger: sectionEl,
        start: 'top 80%',
        once: true,
      },
    });

    gsap.to('.sr-wave-bar', {
      scaleY: 1.55,
      transformOrigin: 'center center',
      duration: 0.58,
      stagger: {
        each: 0.07,
        repeat: -1,
        yoyo: true,
      },
      ease: 'sine.inOut',
    });
  }, sectionEl);
}

/**
 * Phase 7 — Pinned Healthcare Routing (Desktop +=230%, scrub 0.65; Mobile vertical)
 */
export function animatePinnedCareRouting(
  sectionEl: HTMLElement | null,
  incomingPathEl: SVGPathElement | null,
  branchPathEl: SVGPathElement | null,
  markerEl: SVGCircleElement | null
) {
  if (!sectionEl || prefersReducedMotion()) return null;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 1024px)',
      isMobile: '(max-width: 1023px)',
    },
    (context) => {
      const isDesktop = context.conditions?.isDesktop ?? false;

      if (!isDesktop) {
        gsap.from('.sr-route-branch-card', {
          y: 16,
          opacity: 0,
          duration: 0.48,
          stagger: 0.08,
          ease: EASE_SMOOTH,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top 82%',
            once: true,
          },
        });
        return;
      }

      const inLen = incomingPathEl ? incomingPathEl.getTotalLength() : 0;
      const brLen = branchPathEl ? branchPathEl.getTotalLength() : 0;
      if (incomingPathEl) {
        gsap.set(incomingPathEl, { strokeDasharray: inLen, strokeDashoffset: inLen });
      }
      if (branchPathEl) {
        gsap.set(branchPathEl, { strokeDasharray: brLen, strokeDashoffset: brLen });
      }

      const cards = gsap.utils.toArray<HTMLElement>('.sr-route-branch-card', sectionEl);
      const checks = gsap.utils.toArray<HTMLElement>('.sr-route-check', sectionEl);
      const hub = sectionEl.querySelector<HTMLElement>('.sr-route-hub');
      const proxy = { p: 0 };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top top',
          end: '+=230%',
          pin: true,
          scrub: 0.65,
          anticipatePin: 1,
        },
      });

      tl.to(proxy, {
        p: 1,
        duration: 1,
        ease: 'none',
        onUpdate: () => {
          const p = proxy.p;

          // Stage 1: Incoming path (0 -> 0.25)
          const inProg = Math.min(1, p / 0.25);
          if (incomingPathEl && inLen > 0) {
            incomingPathEl.style.strokeDashoffset = String(inLen * (1 - inProg));
          }

          // Central node glow
          if (hub) {
            hub.style.borderColor = p >= 0.2 ? '#D5F64A' : '#303C32';
            hub.style.boxShadow =
              p >= 0.2 ? '0 0 36px -8px rgba(213, 246, 74, 0.35)' : 'none';
          }

          // Stage 2: Branch SVG path + moving marker (0.25 -> 0.8)
          const brProg = Math.max(0, Math.min(1, (p - 0.25) / 0.55));
          if (branchPathEl && brLen > 0) {
            const drawn = brLen * brProg;
            branchPathEl.style.strokeDashoffset = String(brLen - drawn);
            if (markerEl) {
              const pt = branchPathEl.getPointAtLength(drawn);
              markerEl.setAttribute('cx', pt.x.toFixed(2));
              markerEl.setAttribute('cy', pt.y.toFixed(2));
            }
          }

          // Stage 3: Branch cards illuminate & checks appear
          cards.forEach((card, idx) => {
            const threshold = 0.45 + idx * 0.12;
            const active = p >= threshold;
            card.style.borderColor = active ? 'rgba(213, 246, 74, 0.55)' : '#303C32';
            card.style.opacity = active ? '1' : '0.68';
          });
          checks.forEach((chk, idx) => {
            const threshold = 0.5 + idx * 0.12;
            chk.style.opacity = p >= threshold ? '1' : '0.35';
            chk.style.transform = p >= threshold ? 'scale(1.1)' : 'scale(0.95)';
          });
        },
      });
    },
    sectionEl
  );

  return mm;
}

/**
 * Phase 8 — Connected Care Progress Timeline (scaleX line + nodes + cards)
 */
export function animateConnectedProgress(sectionEl: HTMLElement | null) {
  if (!sectionEl || prefersReducedMotion()) return null;

  return gsap.context(() => {
    gsap.from('.sr-progress-line', {
      scaleX: 0,
      transformOrigin: 'left center',
      duration: 1.0,
      ease: EASE_SMOOTH,
      clearProps: 'transform',
      scrollTrigger: {
        trigger: sectionEl,
        start: 'top 80%',
        once: true,
      },
    });

    gsap.from('.sr-progress-stage', {
      y: 12,
      opacity: 0,
      duration: 0.45,
      stagger: 0.08,
      ease: EASE_SMOOTH,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: sectionEl,
        start: 'top 80%',
        once: true,
      },
    });

    gsap.from('.sr-connected-card', {
      y: 22,
      opacity: 0,
      duration: 0.55,
      stagger: 0.08,
      ease: EASE_SMOOTH,
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.sr-connected-grid',
        start: 'top 84%',
        once: true,
      },
    });
  }, sectionEl);
}
