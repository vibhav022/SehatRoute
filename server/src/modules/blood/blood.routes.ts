import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';

export const bloodRouter = Router();

const ERAKTKOSH_URL =
  'https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/stockAvailability.cnt';

const RegisterDonorSchema = z.object({
  display_name: z.string().trim().min(2).max(100),
  blood_group: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  city: z.string().trim().min(2).max(80),
  pincode: z.string().trim().max(12).optional().nullable(),
  last_donated_date: z.string().trim().optional().nullable(),
  is_available: z.boolean().default(true),
  consent_to_share_contact: z.boolean(),
  masked_contact_hint: z.string().trim().min(4).max(30),
});

const RequestDonorContactSchema = z.object({
  note: z.string().trim().min(3).max(240),
});

// GET /api/blood-banks/search (also /api/blood/search)
bloodRouter.get('/search', async (req: Request, res: Response) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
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
  if (state) {
    params.push(state);
    conditions.push(`COALESCE(state_name, state) ILIKE $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT * FROM blood_bank_records ${where} ORDER BY verification_status, COALESCE(name, bank_name)`,
      params
    );

    res.json({
      bloodBanks: result.rows,
      officialLiveSearchUrl: ERAKTKOSH_URL,
      disclaimer:
        'Stock is NOT guaranteed until confirmed directly with the blood centre. Check the Last Updated column on official eRaktKosh.',
    });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// Voluntary Donors (Authenticated)
bloodRouter.get('/donors/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT * FROM voluntary_donors WHERE user_id = $1 LIMIT 1`, [
      req.user!.id,
    ]);
    res.json({ donor: result.rows[0] ?? null });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

bloodRouter.post(
  '/donors/register',
  requireAuth,
  validateBody(RegisterDonorSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof RegisterDonorSchema>;
    if (!b.consent_to_share_contact) {
      res.status(400).json({
        error: 'Explicit consent to share masked contact hint is required to register as a discoverable donor.',
      });
      return;
    }

    const upserted = await pool.query(
      `INSERT INTO voluntary_donors
        (user_id, display_name, blood_group, city, state, pincode, last_donated_date,
         is_available, consent_granted, consent_to_share_contact, consent_updated_at, masked_contact_hint, updated_at)
       VALUES ($1, $2, $3, $4, 'Madhya Pradesh', $5, $6::date, $7, TRUE, TRUE, NOW(), $8, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         blood_group = EXCLUDED.blood_group,
         city = EXCLUDED.city,
         pincode = EXCLUDED.pincode,
         last_donated_date = EXCLUDED.last_donated_date,
         is_available = EXCLUDED.is_available,
         consent_granted = TRUE,
         consent_to_share_contact = TRUE,
         consent_updated_at = NOW(),
         masked_contact_hint = EXCLUDED.masked_contact_hint,
         updated_at = NOW()
       RETURNING *`,
      [
        req.user!.id,
        b.display_name,
        b.blood_group,
        b.city,
        b.pincode ?? null,
        b.last_donated_date || null,
        b.is_available,
        b.masked_contact_hint,
      ]
    );

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: 'blood.donor_registered',
      resourceType: 'voluntary_donor',
      resourceId: upserted.rows[0].id,
      ipAddress: req.ip,
    });

    res.status(201).json({ donor: upserted.rows[0] });
  }
);

bloodRouter.delete('/donors/me', requireAuth, async (req: Request, res: Response) => {
  await pool.query(`DELETE FROM voluntary_donors WHERE user_id = $1`, [req.user!.id]);
  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'blood.donor_withdrawn',
    resourceType: 'voluntary_donor',
    resourceId: req.user!.id,
    ipAddress: req.ip,
  });
  res.json({ ok: true });
});

bloodRouter.get('/donors/match', requireAuth, async (req: Request, res: Response) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const bloodGroup = typeof req.query.bloodGroup === 'string' ? req.query.bloodGroup.trim() : '';

  const conditions: string[] = [
    `is_available = TRUE`,
    `consent_to_share_contact = TRUE`,
    `user_id <> $1`,
  ];
  const params: unknown[] = [req.user!.id];

  if (city) {
    params.push(city);
    conditions.push(`city ILIKE $${params.length}`);
  }
  if (bloodGroup) {
    params.push(bloodGroup);
    conditions.push(`blood_group = $${params.length}`);
  }

  try {
    const result = await pool.query(
      `SELECT id, display_name, blood_group, city, pincode, masked_contact_hint, last_donated_date
       FROM voluntary_donors
       WHERE ${conditions.join(' AND ')}
       ORDER BY updated_at DESC`,
      params
    );
    res.json({ donors: result.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

bloodRouter.post(
  '/donors/:donorId/request-contact',
  requireAuth,
  validateBody(RequestDonorContactSchema),
  async (req: Request, res: Response) => {
    const donorId = String(req.params.donorId);
    const { note } = req.body as z.infer<typeof RequestDonorContactSchema>;

    const dRes = await pool.query(
      `SELECT user_id, display_name FROM voluntary_donors
       WHERE id = $1 AND is_available = TRUE AND consent_to_share_contact = TRUE LIMIT 1`,
      [donorId]
    );
    if (!dRes.rowCount) {
      res.status(404).json({ error: 'Opted-in donor not found' });
      return;
    }

    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
       VALUES ($1, 'blood_donor_request', 'Voluntary Blood Donor Request', $2, 'blood', '/app/blood', '/app/blood')`,
      [dRes.rows[0].user_id, `${req.user!.name} sent a blood request note: "${note}"`]
    );

    res.json({ ok: true, message: 'Notification sent to donor.' });
  }
);
