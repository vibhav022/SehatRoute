import type { RefObject } from 'react';
import { prefersReducedMotion, useGSAP } from '../gsapConfig';
import { createSvgRouteDraw } from '../primitives';

interface UseSvgPathAnimationOptions {
  scopeRef: RefObject<HTMLElement | null>;
  pathRef: RefObject<SVGPathElement | null>;
  markerRef?: RefObject<SVGCircleElement | null>;
  scrub?: boolean;
}

export function useSvgPathAnimation({
  scopeRef,
  pathRef,
  markerRef,
  scrub = false,
}: UseSvgPathAnimationOptions) {
  useGSAP(
    () => {
      if (!scopeRef.current || !pathRef.current || prefersReducedMotion()) return;
      createSvgRouteDraw(
        pathRef.current,
        markerRef?.current ?? null,
        scopeRef.current,
        scrub
      );
    },
    { scope: scopeRef }
  );
}
