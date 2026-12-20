import { pool } from '../config/db';

export interface AuditEventInput {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Persists an audit event into PostgreSQL audit_logs.
 * Fails gracefully if DB is unavailable so callers aren't crashed during transient DB issues.
 */
export async function logAuditEvent(event: AuditEventInput): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO audit_logs
        (actor_user_id, actor_role, action, resource_type, resource_id, metadata_json, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
      [
        event.actorUserId ?? null,
        event.actorRole ?? null,
        event.action,
        event.resourceType,
        event.resourceId ?? null,
        JSON.stringify(event.metadata ?? {}),
        event.ipAddress ?? null,
      ]
    );
  } catch (err) {
    console.error('[AuditLog] Failed to persist audit event:', (err as Error).message);
  }
}
