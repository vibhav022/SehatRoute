import type { RefObject } from 'react';
import { animateHeroChoreography } from '../choreography';
import { prefersReducedMotion, useGSAP } from '../gsapConfig';

interface UseHeroAnimationOptions {
  scopeRef: RefObject<HTMLElement | null>;
  routePathRef: RefObject<SVGPathElement | null>;
  routeMarkerRef: RefObject<SVGCircleElement | null>;
}

export function useHeroAnimation({
  scopeRef,
  routePathRef,
  routeMarkerRef,
}: UseHeroAnimationOptions) {
  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      animateHeroChoreography(
        scopeRef.current,
        routePathRef.current,
        routeMarkerRef.current
      );
    },
    { scope: scopeRef }
  );
}
