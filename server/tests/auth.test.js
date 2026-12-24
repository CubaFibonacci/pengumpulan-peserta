import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import bcrypt from 'bcrypt';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ADMIN_USERNAME,
  TEST_JWT_SECRET,
  VALID_SCORE_PAYLOAD,
  createTestConfig,
  createTestContext,
  insertSubmission,
  loginAdmin,
} from './helpers.js';
import { seedDatabase } from '../db/seed.js';
import { loadConfig } from '../config.js';

const GENERIC_ERROR = 'Username atau password salah.';

describe('seed akun admin', () => {
  it('menyimpan admin dengan password bcrypt (bukan plain text) dan role default admin', async () => {
    const { db } = await createTestContext();

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(ADMIN_USERNAME);
    expect(user).toBeTruthy();
    expect(user.email).toBe(ADMIN_EMAIL);
    expect(user.role).toBe('admin');
    expect(user.created_at).toBeTruthy();
    expect(user.password_hash).not.toBe(ADMIN_PASSWORD);
    expect(user.password_hash).toMatch(/^\$2[aby]\$10\$/);
    expect(await bcrypt.compare(ADMIN_PASSWORD, user.password_hash)).toBe(true);

    // Password plain text tidak boleh tersimpan di kolom mana pun.
    const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
    expect(columns).toEqual(expect.arrayContaining(['id', 'username', 'email', 'password_hash', 'role', 'created_at']));
    const dump = JSON.stringify(db.prepare('SELECT * FROM users').all());
    expect(dump).not.toContain(ADMIN_PASSWORD);
  });

  it('idempoten saat dijalankan ulang, hanya mengurus akun admin, dan tidak menyentuh karya/penilaian peserta', async () => {
    const { db, config, repo } = await createTestContext();
    const fixture = insertSubmission(db, { id: 'sub-1' });
    repo.upsertScore(fixture.id, VALID_SCORE_PAYLOAD, 1);

    const before = db.prepare('SELECT COUNT(*) AS total FROM users').get().total;
    const again = await seedDatabase(db, config);

    expect(again.admin.created).toBe(false);
    expect(again.admin.username).toBe(ADMIN_USERNAME);
    expect(Object.keys(again)).toEqual(['admin']);
    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(before);
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(1);

    const score = repo.getPublicScore('sub-1');
    expect(score.scores).toEqual(VALID_SCORE_PAYLOAD.scores);
    expect(score.note).toBe(VALID_SCORE_PAYLOAD.note);
    expect(repo.getAdminScore('sub-1')).toMatchObject({
      submissionId: 'sub-1',
      session1: null,
      session2: { scores: VALID_SCORE_PAYLOAD.scores, note: VALID_SCORE_PAYLOAD.note },
    });

    // Tabel khusus demo dari versi lama tidak pernah dibuat ulang.
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'score_defaults'").get()).toBeUndefined();
  });

  it('menolak kredensial seed yang kosong/lemah tanpa menyentuh database', async () => {
    const { db, config } = await createTestContext({ seed: false });
    const badConfig = { ...config, adminSeed: { username: 'admin', email: 'bukan-email', password: 'pendek' } };
    await expect(seedDatabase(db, badConfig)).rejects.toThrow(/ADMIN_EMAIL tidak valid|ADMIN_PASSWORD minimal 8 karakter/);
    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(0);
  });

  it('menolak konfigurasi environment yang tidak aman', () => {
    expect(() => createTestConfig({ JWT_SECRET: 'pendek' })).toThrow(/JWT_SECRET/);
    expect(() => createTestConfig({ FRONTEND_ORIGIN: '*' })).toThrow(/wildcard/);
    expect(() => createTestConfig({ FRONTEND_ORIGIN: 'http://localhost:5173/app' })).toThrow(/FRONTEND_ORIGIN/);
    expect(() => createTestConfig({ COOKIE_SAMESITE: 'none' })).toThrow(/COOKIE_SAMESITE/);
    expect(() => createTestConfig({ BCRYPT_SALT_ROUNDS: '8' })).toThrow(/BCRYPT_SALT_ROUNDS/);
    expect(() => createTestConfig({ JWT_EXPIRES_IN: '48h' })).toThrow(/JWT_EXPIRES_IN/);
  });
});

describe('POST /api/auth/login', () => {
  it('berhasil dengan username, memasang JWT di cookie HttpOnly, dan tidak membocorkan token/hash', async () => {
    const { app } = await createTestContext();
    const { res, setCookie } = await loginAdmin(app);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: ADMIN_USERNAME, email: ADMIN_EMAIL, role: 'admin' });
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('password');
    expect(res.body.token).toBeUndefined();
    expect(res.body.accessToken).toBeUndefined();
    expect(res.headers['set-cookie']).toBeTruthy();

    const cookieHeader = setCookie.join('\n');
    expect(cookieHeader).toMatch(/padeco_admin_session=/);
    expect(cookieHeader).toMatch(/HttpOnly/i);
    expect(cookieHeader).toMatch(/SameSite=Strict/i);
    expect(cookieHeader).toMatch(/Path=\/api/);
    expect(cookieHeader).toMatch(/Max-Age=28800/);
    expect(cookieHeader).not.toMatch(/;\s*Secure/i); // development via http

    // JWT di cookie berisi payload minimal sub + role dengan masa berlaku 8 jam.
    const token = decodeURIComponent(setCookie[0].split(';')[0].split('=')[1]);
    const decoded = jwt.verify(token, TEST_JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'padeco-2026-api',
      audience: 'padeco-2026-admin',
    });
    expect(decoded.sub).toBe('1');
    expect(decoded.role).toBe('admin');
    expect(decoded.exp - decoded.iat).toBe(8 * 60 * 60);
    expect(Object.keys(decoded).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'role', 'sub']);
  });

  it('berhasil juga saat login memakai email (tidak peka huruf besar/kecil)', async () => {
    const { app } = await createTestContext();
    const { res } = await loginAdmin(app, { username: ADMIN_EMAIL.toUpperCase() });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe(ADMIN_USERNAME);
  });

  it('memasang flag Secure saat production dan menghormati SameSite=lax', async () => {
    const { app } = await createTestContext({
      configOverrides: { NODE_ENV: 'production', COOKIE_SAMESITE: 'lax', COOKIE_SECURE: 'false' },
    });
    const { res, setCookie } = await loginAdmin(app);

    expect(res.status).toBe(200);
    const cookieHeader = setCookie.join('\n');
    expect(cookieHeader).toMatch(/;\s*Secure/i);
    expect(cookieHeader).toMatch(/SameSite=Lax/i);
    expect(cookieHeader).toMatch(/HttpOnly/i);
  });

  it('mengembalikan pesan generik yang sama untuk password salah dan username tidak terdaftar', async () => {
    const { app } = await createTestContext();

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ username: ADMIN_USERNAME, password: 'PasswordSalah-123' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual({ error: GENERIC_ERROR });
    expect(wrongPassword.headers['set-cookie']).toBeUndefined();

    const unknownUser = await request(app)
      .post('/api/auth/login')
      .send({ username: 'tidak-ada', password: 'PasswordSalah-123' });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body).toEqual({ error: GENERIC_ERROR });
    expect(unknownUser.headers['set-cookie']).toBeUndefined();

    const byEmail = await request(app)
      .post('/api/auth/login')
      .send({ username: 'unknown@padeco2026.id', password: 'PasswordSalah-123' });
    expect(byEmail.status).toBe(401);
    expect(byEmail.body).toEqual({ error: GENERIC_ERROR });
  });

  it('memvalidasi & membersihkan input login (field kosong, tipe salah, karakter berbahaya/SQLi)', async () => {
    const { app } = await createTestContext();

    const empty = await request(app).post('/api/auth/login').send({});
    expect(empty.status).toBe(400);
    expect(empty.body.fieldErrors).toMatchObject({
      username: expect.any(String),
      password: expect.any(String),
    });

    const injection = await request(app)
      .post('/api/auth/login')
      .send({ username: "admin' OR '1'='1' --", password: 'x' });
    expect(injection.status).toBe(400);
    expect(injection.body.fieldErrors.username).toMatch(/tidak valid/i);

    const nullByte = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin\u0000', password: 'x' });
    expect(nullByte.status).toBe(400);

    const wrongTypes = await request(app)
      .post('/api/auth/login')
      .send({ username: { $ne: null }, password: ['array'] });
    expect(wrongTypes.status).toBe(400);
    expect(wrongTypes.headers['set-cookie']).toBeUndefined();

    const tooLongPassword = await request(app)
      .post('/api/auth/login')
      .send({ username: ADMIN_USERNAME, password: 'a'.repeat(201) });
    expect(tooLongPassword.status).toBe(400);
    expect(tooLongPassword.body.fieldErrors.password).toBeTruthy();
  });
});

describe('sesi admin: /api/auth/me & /api/auth/logout', () => {
  it('GET /api/auth/me mengembalikan admin aktif hanya bila cookie JWT valid', async () => {
    const { app } = await createTestContext();

    const anonymous = await request(app).get('/api/auth/me');
    expect(anonymous.status).toBe(401);

    const { cookie } = await loginAdmin(app);
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ username: ADMIN_USERNAME, email: ADMIN_EMAIL, role: 'admin' });
    expect(me.body.user.password_hash).toBeUndefined();
  });

  it('menolak JWT dengan signature salah, kedaluwarsa, atau akun sudah diubah/dihapus', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const forged = jwt.sign({ sub: '1', role: 'admin' }, 'secret-palsu-yang-tidak-dipakai-server-ini-123456', {
      algorithm: 'HS256',
      expiresIn: '8h',
      issuer: 'padeco-2026-api',
      audience: 'padeco-2026-admin',
    });
    const forgedRes = await request(app).get('/api/auth/me').set('Cookie', `padeco_admin_session=${forged}`);
    expect(forgedRes.status).toBe(401);

    const expired = jwt.sign({ sub: '1', role: 'admin' }, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1ms',
      issuer: 'padeco-2026-api',
      audience: 'padeco-2026-admin',
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const expiredRes = await request(app).get('/api/auth/me').set('Cookie', `padeco_admin_session=${expired}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error).toMatch(/berakhir/i);

    const algNone = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${Buffer.from(
      JSON.stringify({ sub: '1', role: 'admin' }),
    ).toString('base64url')}.`;
    const noneRes = await request(app).get('/api/auth/me').set('Cookie', `padeco_admin_session=${algNone}`);
    expect(noneRes.status).toBe(401);

    // Role di database berubah → token lama tidak lagi sah.
    db.prepare("UPDATE users SET role = 'juri' WHERE id = 1").run();
    const demoted = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(demoted.status).toBe(401);

    db.prepare("UPDATE users SET role = 'admin' WHERE id = 1").run();
    db.prepare('DELETE FROM users WHERE id = 1').run();
    const deleted = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(deleted.status).toBe(401);
  });

  it('POST /api/auth/logout menghapus cookie sesi', async () => {
    const { app } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(logout.status).toBe(200);
    expect(logout.body).toEqual({ message: 'Berhasil keluar.' });

    const cleared = (logout.headers['set-cookie'] ?? []).join('\n');
    expect(cleared).toMatch(/padeco_admin_session=;/);
    expect(cleared).toMatch(/HttpOnly/i);
    expect(cleared).toMatch(/SameSite=Strict/i);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/i);

    // Cookie hasil logout sudah kosong → /me menolak.
    const afterLogout = await request(app).get('/api/auth/me').set('Cookie', `padeco_admin_session=`);
    expect(afterLogout.status).toBe(401);
  });
});

describe('rate limiting login (5 percobaan gagal / 15 menit / IP)', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await createTestContext();
  });

  afterEach(() => {
    ctx.db.close();
  });

  it('memblokir dengan 429 setelah 5 percobaan gagal, termasuk saat password benar berikutnya', async () => {
    const { app } = ctx;

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const res = await request(app).post('/api/auth/login').send({ username: ADMIN_USERNAME, password: 'salah-terus' });
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: GENERIC_ERROR });
    }

    const blocked = await request(app).post('/api/auth/login').send({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/Terlalu banyak percobaan/i);
    expect(blocked.headers['ratelimit-policy'] ?? blocked.headers['ratelimit']).toBeTruthy();
    expect(blocked.headers['set-cookie']).toBeUndefined();
  });

  it('percobaan sukses tidak dihitung sebagai kegagalan', async () => {
    const { app } = ctx;

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const res = await request(app).post('/api/auth/login').send({ username: ADMIN_USERNAME, password: 'salah-terus' });
      expect(res.status).toBe(401);
    }

    const ok = await request(app).post('/api/auth/login').send({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD });
    expect(ok.status).toBe(200);

    // Setelah login sukses, jatah percobaan gagal kembali penuh.
    const again = await request(app).post('/api/auth/login').send({ username: ADMIN_USERNAME, password: 'salah-lagi' });
    expect(again.status).toBe(401);
  });

  it('limiter hanya membatasi endpoint login, bukan endpoint publik', async () => {
    const { app } = ctx;

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await request(app).post('/api/auth/login').send({ username: 'tidak-ada', password: 'salah-terus' });
    }
    const blocked = await request(app).post('/api/auth/login').send({ username: 'tidak-ada', password: 'salah-terus' });
    expect(blocked.status).toBe(429);

    const publicList = await request(app).get('/api/submissions');
    expect(publicList.status).toBe(200);
  });
});

describe('konfigurasi produksi', () => {
  it('loadConfig memaksa cookie Secure di production dan menerima beberapa origin', () => {
    const prod = loadConfig({
      NODE_ENV: 'production',
      JWT_SECRET: TEST_JWT_SECRET,
      FRONTEND_ORIGIN: 'https://padeco2026.id, https://www.padeco2026.id/',
      COOKIE_SECURE: 'false',
    });
    expect(prod.cookieSecure).toBe(true);
    expect(prod.frontendOrigins).toEqual(['https://padeco2026.id', 'https://www.padeco2026.id']);
    expect(prod.serveFrontend).toBe(true);
  });
});
