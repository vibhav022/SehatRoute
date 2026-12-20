import type { RefObject } from 'react';
import { animatePinnedCareJourney } from '../choreography';
import { prefersReducedMotion, useGSAP } from '../gsapConfig';

interface UsePinnedStoryOptions {
  sectionRef: RefObject<HTMLElement | null>;
  pathRef: RefObject<SVGPathElement | null>;
  markerRef: RefObject<SVGCircleElement | null>;
}

export function usePinnedStory({
  sectionRef,
  pathRef,
  markerRef,
}: UsePinnedStoryOptions) {
  useGSAP(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return;
      animatePinnedCareJourney(
        sectionRef.current,
        pathRef.current,
        markerRef.current
      );
    },
    { scope: sectionRef }
  );
}
