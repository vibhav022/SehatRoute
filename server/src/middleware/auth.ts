import { NextFunction, Request, Response } from 'express';
import { pool } from '../config/db';
import { hashSessionToken } from '../utils/password';

export type UserRole = 'patient' | 'provider' | 'admin';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  preferred_lang: 'en' | 'hi';
  linked_facility_id: string | null;
}

export const SESSION_COOKIE_NAME = 'sr_session';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      sessionTokenHash?: string;
    }
  }
}

/**
 * Reads sr_session cookie, verifies SHA-256 token hash in sessions table,
 * and attaches req.user if valid and unexpired.
 */
export async function attachSessionUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!rawToken) {
    next();
    return;
  }

  try {
    const tokenHash = hashSessionToken(rawToken);
    const result = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.preferred_language, u.linked_facility_id
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.expires_at > NOW()
         AND u.is_active = TRUE
       LIMIT 1`,
      [tokenHash]
    );

    if (result.rowCount && result.rowCount > 0) {
      const row = result.rows[0];
      req.user = {
        id: row.id,
        name: row.full_name,
        email: row.email,
        role: row.role,
        preferred_lang: row.preferred_language === 'hi' ? 'hi' : 'en',
        linked_facility_id: row.linked_facility_id ?? null,
      };
      req.sessionTokenHash = tokenHash;
    }
  } catch (err) {
    console.error('[AuthMiddleware] Session lookup failed:', (err as Error).message);
  }

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Requires one of roles: ${roles.join(', ')}`,
      });
      return;
    }
    next();
  };
}
