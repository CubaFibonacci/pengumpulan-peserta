import cors from 'cors';
import { rateLimit } from 'express-rate-limit';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Error yang dilempar saat Origin permintaan tidak ada di daftar `FRONTEND_ORIGIN`. */
export class CorsDeniedError extends Error {
  constructor(origin) {
    super(`Origin tidak diizinkan: ${origin}`);
    this.name = 'CorsDeniedError';
    this.code = 'CORS_ORIGIN_DENIED';
    this.status = 403;
  }
}

function normalizeOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * CORS ketat: hanya origin di `FRONTEND_ORIGIN` yang diizinkan, dengan credentials.
 * Tidak pernah memakai wildcard `*`.
 */
export function createCorsMiddleware(config) {
  const allowed = new Set(config.frontendOrigins);

  return cors({
    origin(origin, callback) {
      // Permintaan tanpa Origin (same-origin, curl, health check) diizinkan.
      if (!origin) return callback(null, true);
      const normalized = normalizeOrigin(origin);
      if (normalized && allowed.has(normalized)) return callback(null, true);
      return callback(new CorsDeniedError(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    exposedHeaders: ['RateLimit', 'RateLimit-Policy', 'Retry-After'],
    maxAge: 600,
  });
}

/**
 * Perlindungan CSRF tambahan: untuk request yang mengubah data (POST/PUT/PATCH/DELETE),
 * bila header Origin dikirim browser, nilainya harus origin frontend yang sah atau
 * origin server itu sendiri.
 */
export function createOriginGuard(config) {
  const allowed = new Set(config.frontendOrigins);

  return function originGuard(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();

    const originHeader = req.get('origin');
    if (!originHeader) return next(); // klien non-browser (mis. curl) tanpa cookie korban

    const normalized = normalizeOrigin(originHeader);
    if (normalized && allowed.has(normalized)) return next();

    const selfOrigin = normalizeOrigin(`${req.protocol}://${req.get('host')}`);
    if (normalized && selfOrigin && normalized === selfOrigin) return next();

    return res.status(403).json({ error: 'Asal permintaan tidak diizinkan.' });
  };
}

/**
 * Rate limiter untuk POST /api/auth/login:
 * maksimal 5 percobaan GAGAL per 15 menit per IP. Percobaan sukses tidak dihitung
 * dan mereset hitungan (`skipSuccessfulRequests`).
 */
export function createLoginRateLimiter(config, overrides = {}) {
  return rateLimit({
    windowMs: config.loginRateLimit.windowMs,
    limit: config.loginRateLimit.limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({
        error:
          'Terlalu banyak percobaan login yang gagal. Coba lagi dalam 15 menit atau hubungi administrator.',
      });
    },
    ...overrides,
  });
}
