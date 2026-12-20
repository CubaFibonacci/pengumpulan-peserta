import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SUBMISSION_DEADLINE, formatDeadlineLabel } from './utils/deadline.js';

/** Akar proyek (folder yang berisi package.json). */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DURATION_PATTERN = /^(\d+)([smhd])$/;
const DURATION_UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
const MIN_SESSION_MS = 5 * 60_000;
const MAX_SESSION_MS = 24 * 3_600_000;

function fail(message) {
  throw new Error(`[konfigurasi] ${message}`);
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

/**
 * Mengubah string durasi JWT (`8h`, `30m`, `3600s`, `1d`) menjadi milidetik.
 * @param {string} value
 */
export function parseDurationToMs(value) {
  const match = DURATION_PATTERN.exec(String(value ?? '').trim());
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  return amount * DURATION_UNIT_MS[match[2]];
}

/**
 * Membersihkan & memvalidasi daftar origin frontend (dipisah koma).
 * Wildcard `*` sengaja ditolak karena CORS memakai credentials.
 * @param {string | undefined} raw
 * @returns {string[]}
 */
export function parseFrontendOrigins(raw) {
  const origins = [];
  for (const part of String(raw ?? '').split(',')) {
    const candidate = part.trim();
    if (!candidate) continue;
    if (candidate === '*') {
      fail('FRONTEND_ORIGIN tidak boleh berupa wildcard "*" karena cookie autentikasi dikirim dengan credentials.');
    }
    let url;
    try {
      url = new URL(candidate);
    } catch {
      fail(`FRONTEND_ORIGIN berisi origin yang tidak valid: "${candidate}".`);
    }
    if (!['http:', 'https:'].includes(url.protocol)) {
      fail(`FRONTEND_ORIGIN harus memakai http:// atau https://: "${candidate}".`);
    }
    if (url.username || url.password || (url.pathname && url.pathname !== '/') || url.search || url.hash) {
      fail(`FRONTEND_ORIGIN hanya boleh berisi skema, host, dan port (tanpa path): "${candidate}".`);
    }
    if (!origins.includes(url.origin)) origins.push(url.origin);
  }
  if (origins.length === 0) {
    fail('FRONTEND_ORIGIN wajib diisi, contoh: http://localhost:5173');
  }
  return origins;
}

function parseTrustProxy(raw) {
  const value = String(raw ?? '').trim().toLowerCase();
  if (!value || value === 'false' || value === '0') return false;
  if (value === 'true') return 1; // jumlah hop proxy, bukan `true` (terlalu permisif)
  const hops = Number(value);
  if (Number.isInteger(hops) && hops > 0) return hops;
  // Nilai berupa subnet/loopback diteruskan apa adanya ke Express.
  return raw;
}

/**
 * Memuat dan memvalidasi seluruh konfigurasi server dari environment.
 * Melempar error yang jelas (tanpa membocorkan rahasia) bila konfigurasi wajib kosong.
 *
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} env
 */
export function loadConfig(env = process.env) {
  const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
  const isProduction = nodeEnv === 'production';

  const jwtSecret = String(env.JWT_SECRET ?? '');
  if (jwtSecret.length < 32) {
    fail('JWT_SECRET wajib diisi di .env dan minimal 32 karakter acak. Buat dengan: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  }

  const jwtExpiresIn = String(env.JWT_EXPIRES_IN || '8h').trim();
  const jwtExpiresInMs = parseDurationToMs(jwtExpiresIn);
  if (!jwtExpiresInMs) {
    fail('JWT_EXPIRES_IN tidak valid. Gunakan format seperti 8h, 4h, atau 30m.');
  }
  if (jwtExpiresInMs < MIN_SESSION_MS || jwtExpiresInMs > MAX_SESSION_MS) {
    fail('JWT_EXPIRES_IN harus di antara 5 menit dan 24 jam.');
  }

  const frontendOrigins = parseFrontendOrigins(
    env.FRONTEND_ORIGIN || (isProduction ? '' : 'http://localhost:5173'),
  );

  const cookieSameSite = String(env.COOKIE_SAMESITE || 'strict').trim().toLowerCase();
  if (!['strict', 'lax'].includes(cookieSameSite)) {
    fail('COOKIE_SAMESITE hanya boleh bernilai "strict" atau "lax".');
  }

  // Cookie selalu Secure di production; di luar production bisa diaktifkan lewat env.
  const cookieSecure = isProduction ? true : parseBoolean(env.COOKIE_SECURE, false);

  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail('PORT tidak valid (harus angka 1–65535).');
  }

  const bcryptSaltRounds = Number(env.BCRYPT_SALT_ROUNDS || 12);
  if (!Number.isInteger(bcryptSaltRounds) || bcryptSaltRounds < 10 || bcryptSaltRounds > 15) {
    fail('BCRYPT_SALT_ROUNDS harus bilangan bulat 10–15 (minimal 10).');
  }

  const databaseUrl = String(env.DATABASE_URL || 'file:./data/padeco.db').trim();
  const cookieName = String(env.COOKIE_NAME || 'padeco_admin_session').trim();
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(cookieName)) {
    fail('COOKIE_NAME hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung (3–40 karakter).');
  }

  // Batas waktu pengumpulan karya. Offset WIB (+07:00) ditulis eksplisit karena
  // server produksi (mis. Railway) berjalan di UTC — tanpa offset, penutupan
  // otomatis akan meleset 7 jam.
  const submissionDeadline = String(env.SUBMISSION_DEADLINE || DEFAULT_SUBMISSION_DEADLINE).trim();
  const submissionDeadlineMs = new Date(submissionDeadline).getTime();
  if (!Number.isFinite(submissionDeadlineMs)) {
    fail('SUBMISSION_DEADLINE tidak valid. Gunakan format ISO-8601 dengan offset WIB, contoh: 2026-12-23T23:59:59+07:00.');
  }

  return Object.freeze({
    nodeEnv,
    isProduction,
    port,
    databaseUrl,
    frontendOrigins: Object.freeze(frontendOrigins),
    jwtSecret,
    jwtExpiresIn,
    jwtExpiresInMs,
    jwtIssuer: 'padeco-2026-api',
    jwtAudience: 'padeco-2026-admin',
    jwtAlgorithm: 'HS256',
    cookieName,
    cookieSameSite,
    cookieSecure,
    cookiePath: '/api',
    bcryptSaltRounds,
    submissionDeadline,
    submissionDeadlineMs,
    submissionDeadlineLabel: formatDeadlineLabel(submissionDeadline),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    loginRateLimit: Object.freeze({
      windowMs: 15 * 60 * 1000,
      limit: 5,
    }),
    serveFrontend: parseBoolean(env.SERVE_FRONTEND, isProduction),
    adminSeed: Object.freeze({
      username: String(env.ADMIN_USERNAME ?? '').trim(),
      email: String(env.ADMIN_EMAIL ?? '').trim(),
      password: String(env.ADMIN_PASSWORD ?? ''),
    }),
  });
}
