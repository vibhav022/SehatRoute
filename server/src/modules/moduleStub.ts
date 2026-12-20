import { Request, Response, Router } from 'express';

/**
 * Creates a Phase 0 stub router returning structured 501 responses
 * until the target phase is implemented.
 */
export function createPhaseStubRouter(moduleName: string, phase: number): Router {
  const router = Router();

  router.all('*', (req: Request, res: Response) => {
    res.status(501).json({
      status: `ready_for_phase_${phase}`,
      module: moduleName,
      phase,
      method: req.method,
      path: req.originalUrl,
      message: `${moduleName} endpoints will be implemented in Phase ${phase}.`,
    });
  });

  return router;
}
