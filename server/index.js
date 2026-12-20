import path from 'node:path';
import dotenv from 'dotenv';
import { loadConfig, PROJECT_ROOT } from './config.js';
import { migrate, openDatabase } from './db/index.js';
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
