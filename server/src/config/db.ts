import { Pool } from 'pg';
import { env } from './env';

function shouldUseSsl(connectionString: string): boolean {
  if (process.env.DB_SSL === 'false') return false;
  if (process.env.DB_SSL === 'true') return true;
  if (connectionString.includes('sslmode=require')) return true;
  if (connectionString.includes('supabase.co') || connectionString.includes('supabase.com')) {
    return true;
  }
  return !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');
}

const useSsl = shouldUseSsl(env.DATABASE_URL);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 10000,
  max: 10,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Checks PostgreSQL connectivity without throwing so /api/health
 * can report dbConnected cleanly even before a database is provisioned.
 */
export async function checkDbConnection(): Promise<boolean> {
  try {
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    return true;
  } catch {
    return false;
  }
}
