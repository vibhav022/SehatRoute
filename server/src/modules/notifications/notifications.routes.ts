import { Request, Response, Router } from 'express';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

// GET /api/notifications
notificationsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, type, title, body, category, COALESCE(link_route, link_path) AS link_route, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 25`,
      [req.user!.id]
    );
    const unreadCount = result.rows.filter((r) => !r.is_read).length;
    res.json({ notifications: result.rows, unreadCount });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// PATCH /api/notifications/read-all (registered BEFORE /:id/read)
notificationsRouter.patch('/read-all', async (req: Request, res: Response) => {
  await pool.query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [req.user!.id]);
  res.json({ ok: true });
});

// PATCH /api/notifications/:id/read
notificationsRouter.patch('/:id/read', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const updated = await pool.query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, req.user!.id]
  );
  if (!updated.rowCount) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  res.json({ ok: true });
});
