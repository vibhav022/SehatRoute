import type { RefObject } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '../gsapConfig';

interface UseScrollRevealOptions {
  scopeRef: RefObject<HTMLElement | null>;
  selector?: string;
  y?: number;
  stagger?: number;
  start?: string;
}

export function useScrollReveal({
  scopeRef,
  selector = '.sr-reveal',
  y = 24,
  stagger = 0.08,
  start = 'top 84%',
}: UseScrollRevealOptions) {
  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      const targets = scopeRef.current.querySelectorAll(selector);
      if (!targets.length) return;

      gsap.from(targets, {
        y,
        opacity: 0,
        duration: 0.65,
        stagger,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start,
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );
}
