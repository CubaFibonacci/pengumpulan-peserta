import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { PROJECT_ROOT } from './config.js';
import { createRepository } from './db/repository.js';
import {
  CorsDeniedError,
  createCorsMiddleware,
  createLoginRateLimiter,
  createOriginGuard,
} from './middleware/security.js';
import { createRequireAuth, requireAdmin } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createPublicRouter } from './routes/public.js';
import { createPenilaianRouter } from './routes/penilaian.js';
import { createAdminRouter } from './routes/admin.js';
import { createDisqualificationHandlers } from './routes/disqualification.js';

function buildHelmetOptions(config) {
  if (!config.serveFrontend) {
    // Mode API murni: tolak semua pemuatan resource dari dokumen API.
    return {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
    };
  }

  // Server juga menyajikan SPA hasil build: CSP yang kompatibel dengan aset Vite.
  return {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https://i.ytimg.com'],
        frameSrc: ['https://www.youtube-nocookie.com'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
  };
}

/**
 * Membuat aplikasi Express PADECO 2026 lengkap dengan lapisan keamanan.
 * Dipisah dari `index.js` agar dapat diuji dengan database in-memory + supertest.
 *
 * @param {{
 *   config: ReturnType<import('./config.js').loadConfig>,
 *   db: import('better-sqlite3').Database,
 *   loginRateLimitOverrides?: object,
 * }} options
 */
export function createApp({ config, db, loginRateLimitOverrides } = {}) {
  if (!config) throw new Error('createApp membutuhkan config.');
  if (!db) throw new Error('createApp membutuhkan koneksi database.');

  const repo = createRepository(db);
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy !== false) app.set('trust proxy', config.trustProxy);

  // --- Header keamanan standar (helmet) ---
  app.use(helmet(buildHelmetOptions(config)));

  // --- CORS ketat: hanya origin frontend sah + credentials ---
  app.use(createCorsMiddleware(config));

  // --- Response API tidak boleh di-cache browser/proxy ---
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // --- Tolak request pengubah data dari origin asing (CSRF defense-in-depth) ---
  app.use(createOriginGuard(config));

  // --- Parser body & cookie ---
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  // --- Middleware autentikasi & otorisasi ---
  const requireAuth = createRequireAuth({ repo, config });
  const loginRateLimiter = createLoginRateLimiter(config, loginRateLimitOverrides);

  // --- Rute API ---
  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });
  app.use('/api/auth', createAuthRouter({ repo, config, loginRateLimiter, requireAuth }));
  app.use('/api/penilaian', createPenilaianRouter({ repo, requireAuth, requireAdmin }));
  app.use('/api/admin', createAdminRouter({ repo, requireAuth, requireAdmin }));

  // Alias jalur diskualifikasi yang diminta (mis. `PATCH /api/submissions/:id/disqualify`).
  // Tetap dilindungi JWT admin; hanya mengubah flag status + jejak audit (tanpa hapus data).
  const { disqualify, reinstate } = createDisqualificationHandlers({ repo });
  app.patch('/api/submissions/:id/disqualify', requireAuth, requireAdmin, disqualify);
  app.patch('/api/submissions/:id/reinstate', requireAuth, requireAdmin, reinstate);

  app.use('/api', createPublicRouter({ repo, config }));

  // Endpoint API yang tidak dikenal tetap mengembalikan JSON 404.
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // --- Opsional: sajikan hasil build frontend (dist/) dari origin yang sama ---
  if (config.serveFrontend) {
    const distDir = path.join(PROJECT_ROOT, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir, { index: false, maxAge: '1h' }));
      app.get(['/admin', '/admin/'], (req, res) => res.sendFile(indexHtml));
      app.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (path.extname(req.path)) return next();
        return res.sendFile(indexHtml);
      });
    } else {
      console.warn('[server] SERVE_FRONTEND aktif, tetapi dist/index.html belum ada. Jalankan "npm run build" lebih dulu.');
    }
  }

  // --- Penanganan error terpusat ---
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof CorsDeniedError || err?.code === 'CORS_ORIGIN_DENIED') {
      return res.status(403).json({ error: 'Origin tidak diizinkan mengakses API ini.' });
    }

    if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400 && 'body' in err)) {
      return res.status(400).json({ error: 'Format JSON pada body permintaan tidak valid.' });
    }

    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Ukuran body permintaan terlalu besar.' });
    }

    console.error('[server] Kesalahan tak tertangani:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
  });

  return app;
}
