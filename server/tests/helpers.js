import request from 'supertest';
import bcrypt from 'bcrypt';
import { loadConfig } from '../config.js';
import { migrate, openDatabase } from '../db/index.js';
import { seedDatabase } from '../db/seed.js';
import { createApp } from '../app.js';
import { createRepository } from '../db/repository.js';

export const TEST_JWT_SECRET = 'test-secret-padeco-2026-yang-panjangnya-lebih-dari-32-karakter';
export const ADMIN_USERNAME = 'admin';
export const ADMIN_EMAIL = 'admin@padeco2026.id';
export const ADMIN_PASSWORD = 'RahasiaAdmin-2026!';

/**
 * Membuat konfigurasi uji dari environment tiruan.
 * @param {Record<string, string>} [overrides]
 */
export function createTestConfig(overrides = {}) {
  return loadConfig({
    NODE_ENV: 'test',
    PORT: '4000',
    DATABASE_URL: 'file::memory:',
    FRONTEND_ORIGIN: 'http://localhost:5173',
    JWT_SECRET: TEST_JWT_SECRET,
    JWT_EXPIRES_IN: '8h',
    COOKIE_SAMESITE: 'strict',
    BCRYPT_SALT_ROUNDS: '10',
    ADMIN_USERNAME,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    SEED_DEMO_DATA: 'true',
    ...overrides,
  });
}

/**
 * Membuat konteks uji lengkap: database in-memory, seed admin + demo, dan app Express.
 */
export async function createTestContext({ configOverrides = {}, seed = true, loginRateLimitOverrides } = {}) {
  const config = createTestConfig(configOverrides);
  const db = openDatabase(':memory:');
  migrate(db);
  let seedResult = null;
  if (seed) seedResult = await seedDatabase(db, config);
  const app = createApp({ config, db, loginRateLimitOverrides });
  const repo = createRepository(db);
  return { app, db, config, repo, seedResult };
}

/** Login sebagai admin dan kembalikan header Cookie siap pakai untuk supertest. */
export async function loginAdmin(app, { username = ADMIN_USERNAME, password = ADMIN_PASSWORD } = {}) {
  const res = await request(app).post('/api/auth/login').send({ username, password });
  const setCookie = res.headers['set-cookie'] ?? [];
  const cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
  return { res, cookie, setCookie };
}

/** Membuat akun non-admin (role `juri`) langsung di database. */
export async function createJuriUser(db, { username = 'juri1', email = 'juri1@padeco2026.id', password = 'JuriRahasia-2026!' } = {}) {
  const hash = await bcrypt.hash(password, 10);
  const info = db
    .prepare(
      `INSERT INTO users (username, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'juri', ?)`,
    )
    .run(username, email, hash, new Date().toISOString());
  return { id: Number(info.lastInsertRowid), username, email, password };
}

export const VALID_SCORE_PAYLOAD = {
  scores: {
    liveDemo: 90,
    technical: 86,
    functionality: 88,
    presentation: 85,
    uiux: 87,
  },
  note: 'Penampilan kuat dan rapi.',
};

export const VALID_SUBMISSION_PAYLOAD = {
  members: ['Tim Uji Coba', 'Raka Pratama'],
  institution: 'SMAN 1 Cilegon',
  youtubeUrl: 'https://youtu.be/WhWc3b3KhnY',
};
