import { EASE_SMOOTH, gsap, prefersReducedMotion } from '../gsapConfig';

export function runAuthEntranceAnimation(
  scopeEl: HTMLElement,
  opts: {
    shieldPath: SVGPathElement | null;
    routePath: SVGPathElement | null;
    routeMarker: SVGCircleElement | null;
  }
) {
  if (prefersReducedMotion()) return;

  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 1024px)',
      isMobile: '(max-width: 1023px)',
    },
    (context) => {
      const isMobile = context.conditions?.isMobile ?? false;
      const tl = gsap.timeline({ defaults: { ease: EASE_SMOOTH } });

      tl.from('.sr-auth-brand', {
        y: -10,
        opacity: 0,
        duration: 0.55,
        clearProps: 'transform,opacity',
      })
        .from(
          '.sr-auth-eyebrow',
          {
            y: 12,
            opacity: 0,
            duration: 0.45,
            clearProps: 'transform,opacity',
          },
          '-=0.3'
        )
        .from(
          '.sr-auth-line',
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
          '.sr-auth-sub',
          {
            y: 12,
            opacity: 0,
            duration: 0.45,
            clearProps: 'transform,opacity',
          },
          '-=0.35'
        )
        .from(
          '.sr-auth-benefit',
          {
            y: 14,
            opacity: 0,
            duration: 0.45,
            stagger: 0.06,
            clearProps: 'transform,opacity',
          },
          '-=0.3'
        );

      if (!isMobile) {
        tl.from(
          '.sr-auth-family-wrap',
          {
            clipPath: 'inset(12% 0% 0% 0% round 16px)',
            scale: 1.03,
            opacity: 0,
            duration: 1.0,
            clearProps: 'clipPath,transform,opacity',
          },
          0.18
        );
      }

      tl.from(
        '.sr-auth-card',
        {
          y: 18,
          scale: 0.985,
          opacity: 0,
          duration: 0.75,
          clearProps: 'transform,opacity',
        },
        0.15
      ).from(
        '.sr-auth-trust',
        {
          y: 10,
          opacity: 0,
          duration: 0.45,
          clearProps: 'transform,opacity',
        },
        '-=0.35'
      );

      // SVG Shield & Route Stroke Draw
      if (opts.shieldPath) {
        const len = opts.shieldPath.getTotalLength();
        gsap.set(opts.shieldPath, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(opts.shieldPath, {
          strokeDashoffset: 0,
          duration: 1.15,
          delay: 0.3,
          ease: EASE_SMOOTH,
        });
      }

      if (opts.routePath) {
        const len = opts.routePath.getTotalLength();
        gsap.set(opts.routePath, { strokeDasharray: len, strokeDashoffset: len });
        const prog = { t: 0 };
        gsap.to(prog, {
          t: 1,
          duration: 1.35,
          delay: 0.35,
          ease: EASE_SMOOTH,
          onUpdate: () => {
            if (!opts.routePath) return;
            const drawn = len * prog.t;
            opts.routePath.style.strokeDashoffset = String(len - drawn);
            if (opts.routeMarker && len > 0) {
              const pt = opts.routePath.getPointAtLength(drawn);
              opts.routeMarker.setAttribute('cx', pt.x.toFixed(2));
              opts.routeMarker.setAttribute('cy', pt.y.toFixed(2));
            }
          },
        });
      }
    },
    scopeEl
  );

  return () => mm.revert();
}

export function runAuthTabTransition(panelEl: HTMLElement | null) {
  if (!panelEl || prefersReducedMotion()) return;
  gsap.fromTo(
    panelEl,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', clearProps: 'transform,opacity' }
  );
}
