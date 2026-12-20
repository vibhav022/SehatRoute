import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import {
  canShareItemWithMember,
  CreateFamilyMemberSchema,
  FamilyScopeSchema,
  resolveInitialFamilyShareStatus,
} from './familyRules';

export const familyRouter = Router();

familyRouter.use(requireAuth);

const UpdatePermissionsSchema = z.object({
  allowed_scopes: z.array(FamilyScopeSchema).optional(),
  revoke: z.boolean().optional(),
});

const ShareItemSchema = z.object({
  item_type: z.enum(['care_plan', 'document']),
  item_id: z.string().uuid(),
});

// GET /api/family
familyRouter.get('/', async (req: Request, res: Response) => {
  try {
    const ownedRes = await pool.query(
      `SELECT * FROM family_members WHERE primary_user_id = $1 ORDER BY created_at DESC`,
      [req.user!.id]
    );

    const memberIds = ownedRes.rows.map((m) => m.id as string);
    const sharedItemsRes = memberIds.length
      ? await pool.query(
          `SELECT * FROM family_shared_items WHERE family_member_id = ANY($1::uuid[]) ORDER BY shared_at DESC`,
          [memberIds]
        )
      : { rows: [] };

    const invitesRes = await pool.query(
      `SELECT fm.*, u.full_name AS owner_name, u.email AS owner_email
       FROM family_members fm
       JOIN users u ON u.id = fm.primary_user_id
       WHERE (fm.linked_user_id = $1 OR LOWER(fm.linked_email) = LOWER($2))
         AND fm.primary_user_id <> $1
         AND fm.revoked_at IS NULL
         AND fm.share_status IN ('pending_consent', 'active')
       ORDER BY fm.created_at DESC`,
      [req.user!.id, req.user!.email]
    );

    const members = ownedRes.rows.map((m) => ({
      ...m,
      sharedItems:
        m.revoked_at === null && (m.share_status === 'active' || m.share_status === 'dependent_managed')
          ? sharedItemsRes.rows.filter((si) => si.family_member_id === m.id)
          : [],
    }));

    res.json({ members, incomingInvites: invitesRes.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// POST /api/family
familyRouter.post(
  '/',
  validateBody(CreateFamilyMemberSchema),
  async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof CreateFamilyMemberSchema>;
    const statusRes = resolveInitialFamilyShareStatus(b);
    if (!statusRes.ok) {
      res.status(400).json({ error: statusRes.error });
      return;
    }

    let linkedUserId: string | null = null;
    if (b.linked_email) {
      const uRes = await pool.query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [
        b.linked_email,
      ]);
      linkedUserId = (uRes.rows[0]?.id as string | undefined) ?? null;
    }

    const inserted = await pool.query(
      `INSERT INTO family_members
        (primary_user_id, member_name, relationship, is_adult, linked_email, linked_user_id,
         share_status, allowed_scopes_json, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
       RETURNING *`,
      [
        req.user!.id,
        b.member_name,
        b.relationship,
        b.is_adult,
        b.linked_email ?? null,
        linkedUserId,
        statusRes.shareStatus,
        JSON.stringify(b.allowed_scopes),
        b.notes ?? null,
      ]
    );

    if (linkedUserId) {
      await pool.query(
        `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
         VALUES ($1, 'family_invite', 'Family Care Sharing Invite',
                 $2, 'family', '/app/family', '/app/family')`,
        [
          linkedUserId,
          `${req.user!.name} invited you to opt-in to Family Care sharing.`,
        ]
      );
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: 'family.member_created',
      resourceType: 'family_member',
      resourceId: inserted.rows[0].id,
      metadata: { is_adult: b.is_adult, share_status: statusRes.shareStatus },
      ipAddress: req.ip,
    });

    res.status(201).json({ member: inserted.rows[0] });
  }
);

// PATCH /api/family/:id/accept (linked adult user explicitly accepts)
familyRouter.patch('/:id/accept', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const updated = await pool.query(
    `UPDATE family_members SET
       linked_user_id = $1,
       share_status = 'active',
       consented_at = NOW(),
       revoked_at = NULL,
       updated_at = NOW()
     WHERE id = $2
       AND (linked_user_id = $1 OR LOWER(linked_email) = LOWER($3))
       AND share_status = 'pending_consent'
     RETURNING *`,
    [req.user!.id, id, req.user!.email]
  );

  if (!updated.rowCount) {
    res.status(404).json({ error: 'Pending family consent invite not found for your account' });
    return;
  }

  const m = updated.rows[0];
  await pool.query(
    `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
     VALUES ($1, 'family_accepted', 'Family Member Opted In',
             $2, 'family', '/app/family', '/app/family')`,
    [m.primary_user_id, `${req.user!.name} accepted Family Care sharing.`]
  );

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'family.consent_accepted',
    resourceType: 'family_member',
    resourceId: id,
    ipAddress: req.ip,
  });

  res.json({ member: m });
});

// PATCH /api/family/:id/reject (linked adult user explicitly rejects invite)
familyRouter.patch('/:id/reject', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const updated = await pool.query(
    `UPDATE family_members SET
       share_status = 'revoked',
       revoked_at = NOW(),
       updated_at = NOW()
     WHERE id = $2
       AND (linked_user_id = $1 OR LOWER(linked_email) = LOWER($3))
       AND share_status = 'pending_consent'
     RETURNING *`,
    [req.user!.id, id, req.user!.email]
  );

  if (!updated.rowCount) {
    res.status(404).json({ error: 'Pending family consent invite not found for your account' });
    return;
  }

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'family.consent_rejected',
    resourceType: 'family_member',
    resourceId: id,
    ipAddress: req.ip,
  });

  res.json({ member: updated.rows[0] });
});

// PATCH /api/family/:id/permissions (update scopes or revoke immediately)
familyRouter.patch(
  '/:id/permissions',
  validateBody(UpdatePermissionsSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof UpdatePermissionsSchema>;

    const updated = await pool.query(
      `UPDATE family_members SET
         allowed_scopes_json = COALESCE($1::jsonb, allowed_scopes_json),
         share_status = CASE WHEN $2 = TRUE THEN 'revoked' ELSE share_status END,
         revoked_at = CASE WHEN $2 = TRUE THEN NOW() ELSE revoked_at END,
         updated_at = NOW()
       WHERE id = $3 AND (primary_user_id = $4 OR linked_user_id = $4)
       RETURNING *`,
      [
        b.allowed_scopes ? JSON.stringify(b.allowed_scopes) : null,
        Boolean(b.revoke),
        id,
        req.user!.id,
      ]
    );

    if (!updated.rowCount) {
      res.status(404).json({ error: 'Family member record not found' });
      return;
    }

    if (b.revoke) {
      await pool.query(`DELETE FROM family_shared_items WHERE family_member_id = $1`, [id]);
    }

    await logAuditEvent({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: b.revoke ? 'family.access_revoked' : 'family.permissions_updated',
      resourceType: 'family_member',
      resourceId: id,
      ipAddress: req.ip,
    });

    res.json({ member: updated.rows[0] });
  }
);

// POST /api/family/:id/share-item
familyRouter.post(
  '/:id/share-item',
  validateBody(ShareItemSchema),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const b = req.body as z.infer<typeof ShareItemSchema>;

    const memRes = await pool.query(
      `SELECT * FROM family_members WHERE id = $1 AND primary_user_id = $2 LIMIT 1`,
      [id, req.user!.id]
    );
    if (!memRes.rowCount) {
      res.status(404).json({ error: 'Family member not found' });
      return;
    }

    const mem = memRes.rows[0];
    const allowedScopes = Array.isArray(mem.allowed_scopes_json)
      ? (mem.allowed_scopes_json as string[])
      : [];

    const check = canShareItemWithMember(mem.share_status, mem.revoked_at, allowedScopes, b.item_type);
    if (!check.ok) {
      res.status(403).json({ error: check.error });
      return;
    }

    let label = '';
    if (b.item_type === 'care_plan') {
      const cp = await pool.query(
        `SELECT title FROM care_plans WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [b.item_id, req.user!.id]
      );
      if (!cp.rowCount) {
        res.status(404).json({ error: 'Care plan not found' });
        return;
      }
      label = cp.rows[0].title as string;
    } else {
      const doc = await pool.query(
        `SELECT original_filename FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [b.item_id, req.user!.id]
      );
      if (!doc.rowCount) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      label = doc.rows[0].original_filename as string;
    }

    const inserted = await pool.query(
      `INSERT INTO family_shared_items (family_member_id, owner_user_id, item_type, item_id, label)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (family_member_id, item_type, item_id) DO NOTHING
       RETURNING *`,
      [id, req.user!.id, b.item_type, b.item_id, label]
    );

    res.status(201).json({ sharedItem: inserted.rows[0] ?? { family_member_id: id, label } });
  }
);

// DELETE /api/family/:id
familyRouter.delete('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const del = await pool.query(
    `DELETE FROM family_members WHERE id = $1 AND primary_user_id = $2`,
    [id, req.user!.id]
  );
  if (!del.rowCount) {
    res.status(404).json({ error: 'Family member not found' });
    return;
  }

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'family.member_deleted',
    resourceType: 'family_member',
    resourceId: id,
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});
