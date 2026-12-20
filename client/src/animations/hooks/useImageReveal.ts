import type { RefObject } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '../gsapConfig';
import { createImageParallax } from '../primitives';

interface UseImageRevealOptions {
  scopeRef: RefObject<HTMLElement | null>;
  imageSelector?: string;
  parallaxSelector?: string;
  parallaxYPercent?: number;
}

export function useImageReveal({
  scopeRef,
  imageSelector = '.sr-img-reveal',
  parallaxSelector,
  parallaxYPercent = -6,
}: UseImageRevealOptions) {
  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;

      const revealEls = scopeRef.current.querySelectorAll(imageSelector);
      if (revealEls.length) {
        gsap.from(revealEls, {
          clipPath: 'inset(10% 0% 10% 0% round 20px)',
          scale: 1.05,
          opacity: 0,
          duration: 0.85,
          ease: 'power3.out',
          clearProps: 'clipPath,transform,opacity',
          scrollTrigger: {
            trigger: scopeRef.current,
            start: 'top 82%',
            once: true,
          },
        });
      }

      if (parallaxSelector) {
        createImageParallax(scopeRef.current, parallaxSelector, parallaxYPercent);
      }
    },
    { scope: scopeRef }
  );
}
