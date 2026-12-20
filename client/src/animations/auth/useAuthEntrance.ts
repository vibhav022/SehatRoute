import type { RefObject } from 'react';
import { prefersReducedMotion, useGSAP } from '../gsapConfig';
import { runAuthEntranceAnimation } from './authAnimations';

interface UseAuthEntranceOptions {
  scopeRef: RefObject<HTMLElement>;
  shieldPathRef: RefObject<SVGPathElement>;
  routePathRef: RefObject<SVGPathElement>;
  routeMarkerRef: RefObject<SVGCircleElement>;
}

export function useAuthEntrance({
  scopeRef,
  shieldPathRef,
  routePathRef,
  routeMarkerRef,
}: UseAuthEntranceOptions) {
  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      return runAuthEntranceAnimation(scopeRef.current, {
        shieldPath: shieldPathRef.current,
        routePath: routePathRef.current,
        routeMarker: routeMarkerRef.current,
      });
    },
    { scope: scopeRef }
  );
}
