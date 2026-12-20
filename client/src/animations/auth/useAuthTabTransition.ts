import type { RefObject } from 'react';
import { useGSAP } from '../gsapConfig';
import { runAuthTabTransition } from './authAnimations';

export function useAuthTabTransition(
  panelRef: RefObject<HTMLElement>,
  routeKey: string
) {
  useGSAP(
    () => {
      runAuthTabTransition(panelRef.current);
    },
    { scope: panelRef, dependencies: [routeKey] }
  );
}
