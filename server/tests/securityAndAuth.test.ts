import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../src/config/env';
import { hashPassword, hashSessionToken, verifyPassword } from '../src/utils/password';

const mockQuery = vi.fn();

vi.mock('../src/config/db', () => ({
  pool: {
    query: (...args: unknown[]) => mockQuery(...args),
    connect: vi.fn(),
  },
  checkDbConnection: vi.fn().mockResolvedValue(true),
}));

vi.mock('../src/services/storage', async () => {
  const actual = await vi.importActual<typeof import('../src/services/storage')>(
    '../src/services/storage'
  );
  return {
    ...actual,
    privateStorage: {
      ...actual.privateStorage,
      deletePrivateFile: vi.fn().mockResolvedValue(undefined),
    },
  };
});

import { app } from '../src/index';
import { privateStorage } from '../src/services/storage';

describe('Production Config, Auth, RBAC & Account Deletion', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it('rejects weak SESSION_SECRET or missing DATABASE_URL in production', () => {
    const weakRes = parseEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: 'dev_only_change_this_session_secret',
      DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/prod',
    });
    expect(weakRes.success).toBe(false);

    const noDbRes = parseEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: 'a_very_strong_random_production_secret_key_12345',
    });
    expect(noDbRes.success).toBe(false);
  });

  it('hashes and verifies passwords with scrypt timingSafeEqual', () => {
    const hash = hashPassword('MyStrongPass@2026');
    expect(verifyPassword('MyStrongPass@2026', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('enforces 401 unauthenticated and 403 RBAC on /api/admin/overview', async () => {
    const unauth = await request(app).get('/api/admin/overview');
    expect(unauth.status).toBe(401);

    // Mock patient session lookup
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'u-patient',
          full_name: 'Patient One',
          email: 'p@example.com',
          role: 'patient',
          preferred_language: 'en',
          linked_facility_id: null,
        },
      ],
    });

    const forbidden = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', ['sr_session=rawtoken123']);
    expect(forbidden.status).toBe(403);

    // Mock admin session + overview query
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-admin',
            full_name: 'Admin One',
            email: 'a@example.com',
            role: 'admin',
            preferred_language: 'en',
            linked_facility_id: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ verified_facilities: 6, pending_facilities: 1 }],
      });

    const ok = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', ['sr_session=admintoken']);
    expect(ok.status).toBe(200);
    expect(ok.body.overview.verified_facilities).toBe(6);
  });

  it('deletes user account and unlinks physical files on DELETE /api/privacy/account', async () => {
    const tokenHash = hashSessionToken('deltoken');
    expect(tokenHash).toHaveLength(64);

    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-del',
            full_name: 'Del User',
            email: 'del@example.com',
            role: 'patient',
            preferred_language: 'en',
            linked_facility_id: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ storage_key: 'abc-123.pdf' }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // DELETE FROM users
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // audit log

    const res = await request(app)
      .delete('/api/privacy/account')
      .set('Cookie', ['sr_session=deltoken'])
      .send({ confirmText: 'DELETE' });

    expect(res.status).toBe(200);
    expect(res.body.filesUnlinked).toBe(1);
    expect(privateStorage.deletePrivateFile).toHaveBeenCalledWith('abc-123.pdf');
  });
});
