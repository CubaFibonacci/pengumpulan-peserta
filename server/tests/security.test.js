import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  ADMIN_PASSWORD,
  ADMIN_USERNAME,
  VALID_SCORE_PAYLOAD,
  createJuriUser,
  createTestContext,
  insertSubmission,
} from './helpers.js';

describe('CORS ketat + credentials', () => {
  it('mengizinkan origin frontend yang terdaftar beserta credentials', async () => {
    const { app } = await createTestContext();

    const res = await request(app).get('/api/submissions').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    expect(res.headers.vary).toMatch(/Origin/i);
  });

  it('menolak origin asing tanpa header Access-Control-Allow-Origin', async () => {
    const { app } = await createTestContext();

    const res = await request(app).get('/api/submissions').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.headers['access-control-allow-credentials']).toBeUndefined();
    expect(res.body.error).toMatch(/Origin tidak diizinkan/i);
  });

  it('menangani preflight OPTIONS hanya untuk origin yang diizinkan', async () => {
    const { app } = await createTestContext();

    const allowed = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');
    expect(allowed.status).toBe(204);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    expect(allowed.headers['access-control-allow-methods']).toMatch(/POST/);

    const denied = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(denied.status).toBe(403);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('hanya mengizinkan origin dari FRONTEND_ORIGIN (bukan origin lain di localhost)', async () => {
    const { app } = await createTestContext({
      configOverrides: { FRONTEND_ORIGIN: 'https://padeco2026.id,https://www.padeco2026.id' },
    });

    const ok = await request(app).get('/api/submissions').set('Origin', 'https://www.padeco2026.id');
    expect(ok.status).toBe(200);
    expect(ok.headers['access-control-allow-origin']).toBe('https://www.padeco2026.id');

    const localhost = await request(app).get('/api/submissions').set('Origin', 'http://localhost:5173');
    expect(localhost.status).toBe(403);
  });

  it('menolak request pengubah data (POST) dari origin asing meski CORS dilewati', async () => {
    const { app } = await createTestContext();

    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });
});

describe('header keamanan (helmet) & parser', () => {
  it('memasang header keamanan standar dan menyembunyikan x-powered-by', async () => {
    const { app } = await createTestContext();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('mengembalikan JSON error yang rapi untuk body JSON rusak / terlalu besar / endpoint tak dikenal', async () => {
    const { app } = await createTestContext();

    const broken = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username": "admin", ');
    expect(broken.status).toBe(400);
    expect(broken.body.error).toMatch(/JSON/i);

    const huge = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'x'.repeat(40 * 1024) });
    expect(huge.status).toBe(413);
    expect(huge.body.error).toBeTruthy();

    const unknown = await request(app).get('/api/tidak-ada');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error).toBeTruthy();
  });
});

describe('RBAC: seluruh endpoint sensitif admin terlindungi', () => {
  const PROTECTED_ENDPOINTS = [
    ['GET', '/api/admin/submissions'],
    ['GET', '/api/admin/scores'],
    ['GET', '/api/admin/users'],
    ['GET', '/api/admin/settings/gallery'],
    ['PATCH', '/api/admin/settings/gallery'],
    ['PUT', '/api/admin/settings/gallery'],
    ['POST', '/api/admin/submissions'],
    ['PUT', '/api/admin/submissions/sub-1'],
    ['DELETE', '/api/admin/submissions/sub-1'],
    ['DELETE', '/api/admin/participants'],
    ['POST', '/api/penilaian/sub-1'],
    ['PUT', '/api/penilaian/sub-1'],
  ];

  it('tanpa cookie login → 401 Unauthorized untuk semua endpoint admin', async () => {
    const { app } = await createTestContext();

    for (const [method, path] of PROTECTED_ENDPOINTS) {
      const res = await request(app)[method.toLowerCase()](path).send(VALID_SCORE_PAYLOAD);
      expect(res.status, `${method} ${path}`).toBe(401);
      expect(res.body.error).toBeTruthy();
    }
  });

  it('token tidak valid / cookie palsu → 401 Unauthorized', async () => {
    const { app } = await createTestContext();
    const res = await request(app)
      .put('/api/penilaian/sub-1')
      .set('Cookie', 'padeco_admin_session=token.palsu.sekali')
      .send(VALID_SCORE_PAYLOAD);
    expect(res.status).toBe(401);
  });

  it('role non-admin (juri) yang login sah → 403 Forbidden di semua endpoint admin, data tidak berubah', async () => {
    const { app, db, repo } = await createTestContext();
    const juri = await createJuriUser(db);
    insertSubmission(db, { id: 'sub-1' });
    repo.upsertScore(
      'sub-1',
      { scores: { liveDemo: 55, technical: 55, functionality: 55, presentation: 55, uiux: 55 }, note: 'Awal.' },
      null,
    );

    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: juri.username, password: juri.password });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('juri');
    const cookie = (login.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]).join('; ');

    for (const [method, path] of PROTECTED_ENDPOINTS) {
      const res = await request(app)[method.toLowerCase()](path).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
      expect(res.status, `${method} ${path}`).toBe(403);
      expect(res.body.error).toMatch(/Akses ditolak/i);
    }

    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(403);

    // Penilaian sub-1 tidak berubah oleh percobaan juri.
    expect(repo.getPublicScore('sub-1')).toMatchObject({
      scores: { liveDemo: 55, technical: 55, functionality: 55, presentation: 55, uiux: 55 },
      note: 'Awal.',
    });
    // Karya peserta tidak terhapus/diubah.
    expect(repo.getPublicSubmission('sub-1')).toBeTruthy();
    expect(repo.listAdminSubmissions()).toHaveLength(1);
  });
});
