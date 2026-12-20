import { Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { requireAuth, SESSION_COOKIE_NAME } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { logAuditEvent } from '../../services/audit';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../../utils/password';

export const authRouter = Router();

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  preferred_lang: z.enum(['en', 'hi']).optional().default('en'),
  consent_accepted: z.literal(true, {
    errorMap: () => ({ message: 'DPDP privacy consent must be accepted' }),
  }),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const languageSchema = z.object({
  preferred_lang: z.enum(['en', 'hi']),
});

async function createSessionCookie(
  userId: string,
  req: Request,
  res: Response
): Promise<void> {
  // Rotate out any prior session token on re-authentication
  if (req.sessionTokenHash) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [req.sessionTokenHash]);
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO sessions (user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, tokenHash, expiresAt, req.ip ?? null, req.get('user-agent') ?? null]
  );

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    expires: expiresAt,
    path: '/',
  });
}

authRouter.post('/register', authRateLimiter, validateBody(registerSchema), async (req: Request, res: Response) => {
  const { name, email, password, preferred_lang } = req.body as z.infer<typeof registerSchema>;

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = hashPassword(password);
    const inserted = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role, preferred_language)
       VALUES ($1, $2, $3, 'patient', $4)
       RETURNING id, full_name, email, role, preferred_language, linked_facility_id`,
      [email, passwordHash, name, preferred_lang]
    );

    const user = inserted.rows[0];

    await pool.query(
      `INSERT INTO consent_records (user_id, consent_type, policy_version, granted, purpose_summary)
       VALUES ($1, 'platform_account', '2026-v1', TRUE, 'Account creation and healthcare navigation')`,
      [user.id]
    );

    await createSessionCookie(user.id, req, res);
    await logAuditEvent({
      actorUserId: user.id,
      actorRole: 'patient',
      action: 'user.register',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      user: {
        id: user.id,
        name: user.full_name,
        email: user.email,
        role: user.role,
        preferred_lang: user.preferred_language,
        linked_facility_id: user.linked_facility_id ?? null,
      },
    });
  } catch (err) {
    console.error('[auth/register] Error:', err instanceof Error ? err.message : err);
    res.status(503).json({
      error: 'Unable to complete registration (database unavailable).',
    });
  }
});

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req: Request, res: Response) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;

  if (env.NODE_ENV === 'production' && email.endsWith('.demo')) {
    res.status(403).json({ error: 'Demo accounts are disabled in production.' });
    return;
  }

  try {
    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, role, preferred_language, linked_facility_id, is_active
       FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );

    if (!result.rowCount) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const row = result.rows[0];
    if (!row.is_active || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    await createSessionCookie(row.id, req, res);
    await logAuditEvent({
      actorUserId: row.id,
      actorRole: row.role,
      action: 'user.login',
      resourceType: 'session',
      resourceId: row.id,
      ipAddress: req.ip,
    });

    res.json({
      user: {
        id: row.id,
        name: row.full_name,
        email: row.email,
        role: row.role,
        preferred_lang: row.preferred_language === 'hi' ? 'hi' : 'en',
        linked_facility_id: row.linked_facility_id ?? null,
      },
    });
  } catch (err) {
    console.error('[auth/login] Error:', err instanceof Error ? err.message : err);
    res.status(503).json({
      error: 'Unable to sign in (database unavailable — check PostgreSQL connection).',
    });
  }
});

authRouter.post('/logout', async (req: Request, res: Response) => {
  if (req.sessionTokenHash) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [req.sessionTokenHash]);
  }
  if (req.user) {
    await logAuditEvent({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'user.logout',
      resourceType: 'session',
      resourceId: req.user.id,
      ipAddress: req.ip,
    });
  }
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ ok: true });
});

authRouter.get('/me', (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  res.json({ user: req.user });
});

authRouter.patch(
  '/language',
  requireAuth,
  validateBody(languageSchema),
  async (req: Request, res: Response) => {
    const { preferred_lang } = req.body as z.infer<typeof languageSchema>;
    await pool.query('UPDATE users SET preferred_language = $1, updated_at = NOW() WHERE id = $2', [
      preferred_lang,
      req.user!.id,
    ]);
    res.json({ ok: true, preferred_lang });
  }
);
