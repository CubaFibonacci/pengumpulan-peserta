/**
 * Script seed terpisah: `npm run seed`
 * Membuat / memperbarui akun admin awal dari kredensial di `.env`
 * (ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD) dan data contoh bila aktif.
 */
import path from 'node:path';
import dotenv from 'dotenv';
import { loadConfig, PROJECT_ROOT } from '../config.js';
import { migrate, openDatabase } from '../db/index.js';
import { seedDatabase } from '../db/seed.js';

dotenv.config({ path: path.join(PROJECT_ROOT, '.env'), quiet: true });

async function main() {
  const config = loadConfig(process.env);
  const db = openDatabase(config.databaseUrl);

  try {
    migrate(db);
    const result = await seedDatabase(db, config);

    console.log(
      `[seed] Akun admin ${result.admin.created ? 'dibuat' : 'diperbarui'}: ${result.admin.username} <${result.admin.email}> (role: ${result.admin.role})`,
    );
    console.log(`[seed] Hash password bcrypt (cost ${config.bcryptSaltRounds}) tersimpan di tabel users.`);

    if (config.demoDataEnabled) {
      console.log(
        `[seed] Data contoh dipastikan tersedia: ${result.demoSubmissions} karya, ${result.demoScores} skor bawaan.`,
      );
    } else {
      console.log('[seed] SEED_DEMO_DATA=false — data contoh dilewati.');
    }
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(`[seed] Gagal: ${error.message}`);
  process.exitCode = 1;
});
