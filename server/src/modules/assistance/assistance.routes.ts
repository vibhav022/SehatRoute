import { Request, Response, Router } from 'express';
import { pool } from '../../config/db';
import { validateBody } from '../../middleware/validate';
import { AyushmanMatchInputSchema, runAyushmanMatcher } from './ayushmanMatcher';

export const schemesRouter = Router();
export const assistanceRouter = Router();

// GET /api/schemes/search?q=&jurisdiction=&state=&category=&includeAll=
schemesRouter.get('/search', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const jurisdiction = typeof req.query.jurisdiction === 'string' ? req.query.jurisdiction.trim() : '';
  const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const includeAll = req.query.includeAll === 'true';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!includeAll) {
    conditions.push(`verification_status = 'verified'`);
  }
  if (jurisdiction) {
    params.push(jurisdiction);
    conditions.push(`COALESCE(jurisdiction, level) = $${params.length}`);
  }
  if (state) {
    params.push(state);
    conditions.push(`(state_name IS NULL OR state_name ILIKE $${params.length})`);
  }
  if (category) {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(name ILIKE $${params.length}
        OR COALESCE(name_hi, '') ILIKE $${params.length}
        OR COALESCE(cover_scope_summary, summary) ILIKE $${params.length})`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT * FROM schemes ${where} ORDER BY jurisdiction, name`,
      params
    );
    res.json({ schemes: result.rows });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view schemes.',
    });
  }
});

// POST /api/schemes/ayushman-match (pure deterministic; works even if DB offline)
schemesRouter.post(
  '/ayushman-match',
  validateBody(AyushmanMatchInputSchema),
  async (req: Request, res: Response) => {
    const result = runAyushmanMatcher(req.body);

    // Optionally enrich with objective PM-JAY empanelled facility count when DB reachable
    let pmjayFacilityCount: number | null = null;
    try {
      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM facilities WHERE verification_status = 'verified' AND pmjay_empaneled = TRUE`
      );
      pmjayFacilityCount = countRes.rows[0]?.cnt ?? 0;
    } catch {
      pmjayFacilityCount = null;
    }

    res.json({
      ...result,
      pmjayEmpanelledFacilitiesCount: pmjayFacilityCount,
    });
  }
);

// GET /api/assistance/ngos?q=&city=&assistanceType=&includePending=
assistanceRouter.get('/ngos', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const assistanceType =
    typeof req.query.assistanceType === 'string' ? req.query.assistanceType.trim() : '';
  const includePending = req.query.includePending === 'true';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!includePending) {
    conditions.push(`verification_status = 'verified'`);
  }
  if (city) {
    params.push(city);
    conditions.push(`city ILIKE $${params.length}`);
  }
  if (assistanceType) {
    params.push(assistanceType);
    conditions.push(`assistance_type = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(COALESCE(org_name, organization_name) ILIKE $${params.length}
        OR COALESCE(conditions_supported, '') ILIKE $${params.length})`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT * FROM ngo_programmes ${where} ORDER BY verification_status, COALESCE(org_name, organization_name)`,
      params
    );
    res.json({
      ngos: result.rows,
      trustNotice:
        'Unverified phone numbers and unconfirmed charities are hidden by default. Admins must confirm assistance scope, conditions, and date before public listing.',
    });
  } catch {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: 'Connect PostgreSQL and run migrations/seed to view NGO assistance directory.',
    });
  }
});
