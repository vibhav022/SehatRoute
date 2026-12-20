import { Request, Response, Router } from 'express';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { DatabaseUnavailableError } from '../facilities/facilities.service';
import {
  AddCarePlanItemSchema,
  CreateCarePlanSchema,
  CreateQuotationSchema,
  EstimateRequestSchema,
  PatchCarePlanItemSchema,
  PatchCarePlanSchema,
  RoomRentSimSchema,
} from './costs.schema';
import { estimateCostsService, getBenchmarksService } from './costs.service';
import { getModelCard } from './mlPredictor';
import { simulateRoomRentDeduction } from './roomRentSimulator';

export const costsRouter = Router();
export const carePlansRouter = Router();
export const quotationsRouter = Router();

function handleDbError(err: unknown, res: Response): boolean {
  if (err instanceof DatabaseUnavailableError) {
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      dbAvailable: false,
      message: err.message,
    });
    return true;
  }
  return false;
}

// ============================================================================
// /api/costs/*
// ============================================================================

costsRouter.get('/model-card', (_req: Request, res: Response) => {
  res.json(getModelCard());
});

costsRouter.get('/benchmarks', async (_req: Request, res: Response) => {
  try {
    const data = await getBenchmarksService();
    res.json(data);
  } catch (err) {
    if (!handleDbError(err, res)) throw err;
  }
});

costsRouter.post(
  '/estimate',
  validateBody(EstimateRequestSchema),
  async (req: Request, res: Response) => {
    try {
      const data = await estimateCostsService(req.body);
      res.json(data);
    } catch (err) {
      if (!handleDbError(err, res)) throw err;
    }
  }
);

costsRouter.post(
  '/room-rent-sim',
  validateBody(RoomRentSimSchema),
  (req: Request, res: Response) => {
    const result = simulateRoomRentDeduction(req.body);
    res.json(result);
  }
);

// ============================================================================
// /api/care-plans/* (Authenticated, strictly scoped to req.user.id)
// ============================================================================

carePlansRouter.use(requireAuth);

carePlansRouter.get('/', async (req: Request, res: Response) => {
  try {
    const plansRes = await pool.query(
      `SELECT cp.*, f.name AS facility_name
       FROM care_plans cp
       LEFT JOIN facilities f ON f.id = cp.facility_id
       WHERE cp.user_id = $1
       ORDER BY cp.updated_at DESC`,
      [req.user!.id]
    );

    const planIds = plansRes.rows.map((p) => p.id as string);
    const itemsRes = planIds.length
      ? await pool.query(
          `SELECT * FROM care_plan_items WHERE care_plan_id = ANY($1::uuid[]) ORDER BY step_order, created_at`,
          [planIds]
        )
      : { rows: [] };

    const plans = plansRes.rows.map((plan) => {
      const items = itemsRes.rows.filter((i) => i.care_plan_id === plan.id);
      const knownMin = items.reduce(
        (acc, i) => acc + (i.estimated_min_inr !== null ? Number(i.estimated_min_inr) : 0),
        0
      );
      const knownMax = items.reduce(
        (acc, i) => acc + (i.estimated_max_inr !== null ? Number(i.estimated_max_inr) : 0),
        0
      );
      const actualTotal = items.reduce(
        (acc, i) => acc + (i.actual_inr !== null ? Number(i.actual_inr) : 0),
        0
      );
      const unknownCount = items.filter((i) => i.estimated_min_inr === null).length;

      return {
        ...plan,
        items,
        summary: {
          knownMinInr: knownMin,
          knownMaxInr: knownMax,
          actualSpentInr: actualTotal,
          unknownCount,
        },
      };
    });

    res.json({ plans });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

carePlansRouter.post(
  '/',
  validateBody(CreateCarePlanSchema),
  async (req: Request, res: Response) => {
    const body = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const planRes = await client.query(
        `INSERT INTO care_plans (user_id, facility_id, copilot_session_id, title, target_budget_inr, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          req.user!.id,
          body.facility_id ?? null,
          body.copilot_session_id ?? null,
          body.title,
          body.target_budget_inr ?? null,
          body.notes ?? null,
        ]
      );
      const plan = planRes.rows[0];

      let hasDueDate = false;
      for (let i = 0; i < body.items.length; i += 1) {
        const it = body.items[i];
        if (it.due_date) hasDueDate = true;
        await client.query(
          `INSERT INTO care_plan_items
            (care_plan_id, step_order, item_type, category, title, label, service_id,
             estimated_min_inr, estimated_max_inr, actual_inr, price_source_type, evidence_level, due_date, notes)
           VALUES ($1, $2, $3, $3, $4, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            plan.id,
            i + 1,
            it.category,
            it.label,
            it.service_id ?? null,
            it.estimated_min_inr ?? null,
            it.estimated_max_inr ?? null,
            it.actual_inr ?? null,
            it.price_source_type ?? null,
            it.evidence_level ?? null,
            it.due_date ?? null,
            it.notes ?? null,
          ]
        );
      }

      if (hasDueDate) {
        await client.query(
          `INSERT INTO notifications (user_id, title, body, category, link_path)
           VALUES ($1, $2, $3, 'care_plan', '/app/costs')`,
          [
            req.user!.id,
            'CareBasket Reminder Saved',
            `Your care plan "${body.title}" includes due-dated items.`,
          ]
        );
      }

      await client.query('COMMIT');
      res.status(201).json({ plan });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
);

carePlansRouter.get('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const planRes = await pool.query(
    `SELECT * FROM care_plans WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, req.user!.id]
  );
  if (!planRes.rowCount) {
    res.status(404).json({ error: 'Care plan not found' });
    return;
  }
  const itemsRes = await pool.query(
    `SELECT * FROM care_plan_items WHERE care_plan_id = $1 ORDER BY step_order, created_at`,
    [id]
  );
  res.json({ plan: { ...planRes.rows[0], items: itemsRes.rows } });
});

carePlansRouter.patch(
  '/:id',
  validateBody(PatchCarePlanSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body;
    const updated = await pool.query(
      `UPDATE care_plans SET
         title = COALESCE($1, title),
         target_budget_inr = COALESCE($2, target_budget_inr),
         status = COALESCE($3, status),
         notes = COALESCE($4, notes),
         updated_at = NOW()
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [b.title ?? null, b.target_budget_inr ?? null, b.status ?? null, b.notes ?? null, id, req.user!.id]
    );
    if (!updated.rowCount) {
      res.status(404).json({ error: 'Care plan not found' });
      return;
    }
    res.json({ plan: updated.rows[0] });
  }
);

carePlansRouter.delete('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const del = await pool.query(`DELETE FROM care_plans WHERE id = $1 AND user_id = $2`, [
    id,
    req.user!.id,
  ]);
  if (!del.rowCount) {
    res.status(404).json({ error: 'Care plan not found' });
    return;
  }
  res.json({ ok: true });
});

carePlansRouter.post(
  '/:id/items',
  validateBody(AddCarePlanItemSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const ownerCheck = await pool.query(`SELECT title FROM care_plans WHERE id = $1 AND user_id = $2`, [
      id,
      req.user!.id,
    ]);
    if (!ownerCheck.rowCount) {
      res.status(404).json({ error: 'Care plan not found' });
      return;
    }
    const b = req.body;
    const inserted = await pool.query(
      `INSERT INTO care_plan_items
        (care_plan_id, item_type, category, title, label, service_id,
         estimated_min_inr, estimated_max_inr, actual_inr, price_source_type, evidence_level, due_date, notes)
       VALUES ($1, $2, $2, $3, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        id,
        b.category,
        b.label,
        b.service_id ?? null,
        b.estimated_min_inr ?? null,
        b.estimated_max_inr ?? null,
        b.actual_inr ?? null,
        b.price_source_type ?? null,
        b.evidence_level ?? null,
        b.due_date ?? null,
        b.notes ?? null,
      ]
    );
    if (b.due_date) {
      await pool.query(
        `INSERT INTO notifications (user_id, title, body, category, link_path)
         VALUES ($1, $2, $3, 'care_plan', '/app/costs')`,
        [
          req.user!.id,
          'CareBasket Item Reminder',
          `Added "${b.label}" with due date ${b.due_date}.`,
        ]
      );
    }
    res.status(201).json({ item: inserted.rows[0] });
  }
);

carePlansRouter.patch(
  '/:id/items/:itemId',
  validateBody(PatchCarePlanItemSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const itemId = String(req.params.itemId);
    const b = req.body;

    const updated = await pool.query(
      `UPDATE care_plan_items cpi SET
         is_completed = COALESCE($1, cpi.is_completed),
         actual_inr = COALESCE($2, cpi.actual_inr),
         due_date = COALESCE($3, cpi.due_date),
         notes = COALESCE($4, cpi.notes)
       FROM care_plans cp
       WHERE cpi.id = $5
         AND cpi.care_plan_id = cp.id
         AND cp.id = $6
         AND cp.user_id = $7
       RETURNING cpi.*`,
      [
        b.is_completed ?? null,
        b.actual_inr ?? null,
        b.due_date ?? null,
        b.notes ?? null,
        itemId,
        id,
        req.user!.id,
      ]
    );
    if (!updated.rowCount) {
      res.status(404).json({ error: 'Care plan item not found' });
      return;
    }
    res.json({ item: updated.rows[0] });
  }
);

carePlansRouter.delete('/:id/items/:itemId', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const itemId = String(req.params.itemId);

  const del = await pool.query(
    `DELETE FROM care_plan_items cpi
     USING care_plans cp
     WHERE cpi.id = $1
       AND cpi.care_plan_id = cp.id
       AND cp.id = $2
       AND cp.user_id = $3`,
    [itemId, id, req.user!.id]
  );
  if (!del.rowCount) {
    res.status(404).json({ error: 'Care plan item not found' });
    return;
  }
  res.json({ ok: true });
});

// ============================================================================
// /api/quotations/* (Authenticated patient quote requests)
// ============================================================================

quotationsRouter.use(requireAuth);

quotationsRouter.post(
  '/',
  validateBody(CreateQuotationSchema),
  async (req: Request, res: Response) => {
    const b = req.body;
    const inserted = await pool.query(
      `INSERT INTO quotation_requests
        (patient_user_id, facility_id, service_id, custom_service_label, preferred_ward, patient_notes, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $6, 'requested')
       RETURNING *`,
      [
        req.user!.id,
        b.facility_id,
        b.service_id ?? null,
        b.custom_service_label ?? null,
        b.preferred_ward,
        b.notes ?? null,
      ]
    );

    // Notify linked provider user if one exists
    const provRes = await pool.query(
      `SELECT id FROM users WHERE role = 'provider' AND linked_facility_id = $1 LIMIT 1`,
      [b.facility_id]
    );
    if (provRes.rowCount) {
      await pool.query(
        `INSERT INTO notifications (user_id, title, body, category, link_path)
         VALUES ($1, 'New Quotation Request', 'A patient requested a treatment quotation.', 'quotation', '/provider/quotes')`,
        [provRes.rows[0].id]
      );
    }

    res.status(201).json({ quotation: inserted.rows[0] });
  }
);

quotationsRouter.get('/mine', async (req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT
       qr.*,
       f.name AS facility_name,
       s.standard_name AS service_name
     FROM quotation_requests qr
     JOIN facilities f ON f.id = qr.facility_id
     LEFT JOIN services s ON s.id = qr.service_id
     WHERE qr.patient_user_id = $1
     ORDER BY qr.created_at DESC`,
    [req.user!.id]
  );
  res.json({ quotations: result.rows });
});
