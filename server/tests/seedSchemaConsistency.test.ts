import fs from 'fs';
import path from 'path';
import type { PoolClient } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { seedPhase6 } from '../src/db/seedPhase6';

const REPO_ROOT = path.resolve(__dirname, '../..');
const MIGRATIONS_DIR = path.join(REPO_ROOT, 'database/migrations');
const SEED_PATH = path.join(REPO_ROOT, 'server/src/db/seed.ts');

describe('Database Migrations & Seed Schema Consistency', () => {
  it('includes additive migration 010 adding verified_by and verified_at to price_observations', () => {
    const migPath = path.join(MIGRATIONS_DIR, '010_add_price_observations_verified_columns.sql');
    expect(fs.existsSync(migPath)).toBe(true);
    const sql = fs.readFileSync(migPath, 'utf8');
    expect(sql).toMatch(/ALTER TABLE\s+price_observations/i);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS\s+verified_by\s+UUID\s+REFERENCES\s+users\(id\)/i);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS\s+verified_at\s+TIMESTAMPTZ/i);
  });

  it('ensures every column inserted by seed.ts into price_observations exists across migrations 001-010', () => {
    const migrationFiles = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    const allMigrationsSql = migrationFiles
      .map((f) => fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8'))
      .join('\n');

    const seedSource = fs.readFileSync(SEED_PATH, 'utf8');
    const insertMatch = seedSource.match(/INSERT INTO price_observations\s*\(([\s\S]*?)\)\s*VALUES/g);
    expect(insertMatch).not.toBeNull();
    expect(insertMatch!.length).toBeGreaterThanOrEqual(2);

    for (const stmt of insertMatch!) {
      const colBlock = stmt.match(/\(([\s\S]*?)\)/)?.[1] ?? '';
      const cols = colBlock
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      for (const col of cols) {
        expect(allMigrationsSql).toContain(col);
      }
    }
  });

  it('keeps seed.ts idempotent and disables demo users in production', () => {
    const seedSource = fs.readFileSync(SEED_PATH, 'utf8');
    expect(seedSource).toContain('ON CONFLICT (standard_name) DO UPDATE');
    expect(seedSource).toContain('ON CONFLICT (abdm_hfr_id) DO UPDATE');
    expect(seedSource).toContain('ON CONFLICT (facility_id, service_id) DO NOTHING');
    expect(seedSource).toContain('ON CONFLICT (registration_no, state_medical_council) DO NOTHING');
    expect(seedSource).toContain("process.env.NODE_ENV !== 'production'");
  });

  it('matches partial unique index predicate on schemes(code) in seedPhase6.ts', () => {
    const mig6 = fs.readFileSync(path.join(MIGRATIONS_DIR, '006_phase6_assistance.sql'), 'utf8');
    expect(mig6).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS idx_schemes_code_unique ON schemes\(code\) WHERE code IS NOT NULL/i);

    const seed6Source = fs.readFileSync(
      path.join(REPO_ROOT, 'server/src/db/seedPhase6.ts'),
      'utf8',
    );
    expect(seed6Source).toContain('ON CONFLICT (code) WHERE code IS NOT NULL DO UPDATE SET');
    expect(seed6Source).not.toMatch(/ON CONFLICT \(code\) DO UPDATE/i);
  });

  it('runs seedPhase6 idempotently across repeated executions', async () => {
    const queryMock = vi.fn(async (sql: string) => {
      if (sql.includes('SELECT id FROM ngo_programmes')) {
        // First run: 0 rows; second run: 1 row (already exists)
        const callCount = queryMock.mock.calls.filter((c) =>
          String(c[0]).includes('SELECT id FROM ngo_programmes'),
        ).length;
        return callCount <= 2 ? { rowCount: 0, rows: [] } : { rowCount: 1, rows: [{ id: 'ngo-1' }] };
      }
      return { rowCount: 1, rows: [] };
    });

    const mockClient = { query: queryMock } as unknown as PoolClient;
    await seedPhase6(mockClient);
    await seedPhase6(mockClient);

    const ngoInserts = queryMock.mock.calls.filter((c) =>
      String(c[0]).includes('INSERT INTO ngo_programmes'),
    );
    expect(ngoInserts).toHaveLength(2);
  });
});
