import path from 'node:path';
import dotenv from 'dotenv';
import { loadConfig, PROJECT_ROOT } from './config.js';
import { migrate, openDatabase, resolveSqliteFilename } from './db/index.js';
import { createApp } from './app.js';

// Muat variabel lingkungan dari .env di akar proyek (tidak menimpa env yang sudah ada).
dotenv.config({ path: path.join(PROJECT_ROOT, '.env'), quiet: true });

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const db = openDatabase(config.databaseUrl);

if (config.isProduction) {
  const rawUrl = String(config.databaseUrl ?? '').trim();
  const resolvedFilename = resolveSqliteFilename(rawUrl);
  let isRelativePath = false;
  if (!rawUrl.startsWith('file://')) {
    const withoutScheme = rawUrl.startsWith('file:') ? rawUrl.slice(5) : rawUrl;
    const filePath = withoutScheme.split('?')[0];
    isRelativePath = filePath !== '' && !path.isAbsolute(filePath);
  }
  if (resolvedFilename === ':memory:' || isRelativePath) {
    console.warn(
      `[PADECO] PERINGATAN: DATABASE_URL "${config.databaseUrl}" ${
        resolvedFilename === ':memory:'
          ? 'memakai database in-memory'
          : 'memakai path relatif'
      }. Di production, simpan database di Railway Volume dengan path absolut (mis. file:/data/padeco.db) agar data tidak hilang saat deploy/restart.`,
    );
  }
}

migrate(db);

const app = createApp({ config, db });

const server = app.listen(config.port, () => {
  console.log(`[PADECO] API server berjalan di http://localhost:${config.port} (${config.nodeEnv})`);
  console.log(`[PADECO] Origin frontend diizinkan: ${config.frontendOrigins.join(', ')}`);
});

function shutdown(signal) {
  console.log(`\n[PADECO] Menerima ${signal}, menutup server...`);
  server.close(() => {
    try {
      db.close();
    } catch {
      // Abaikan bila koneksi sudah tertutup.
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
