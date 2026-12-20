/**
 * Script pembersih data demo: `npm run cleanup:demo`
 *
 * Menghapus sisa data dummy (karya dengan `is_demo = 1`, penilaiannya, tabel
 * `score_defaults`, dan indeks `idx_submissions_visibility`) dari database lama,
 * lalu menjalankan migrasi terbaru (menambah kolom `github_url` & `deployment_url`).
 *
 * Aman & idempoten: akun admin, karya peserta asli, dan penilaiannya TIDAK disentuh.
 */
import path from 'node:path';
import dotenv from 'dotenv';
import { loadConfig, PROJECT_ROOT } from '../config.js';
import { migrate, openDatabase } from '../db/index.js';

dotenv.config({ path: path.join(PROJECT_ROOT, '.env'), quiet: true });

function tableExists(db, table) {
  return Boolean(
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(table),
  );
}

function tableColumns(db, table) {
  if (!tableExists(db, table)) return [];
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((column) => column.name);
}

function count(db, sql) {
  return db.prepare(sql).get().total;
}

function main() {
  const config = loadConfig(process.env);
  const db = openDatabase(config.databaseUrl);

  try {
    const submissionColumns = tableColumns(db, 'submissions');
    const scoreColumns = tableColumns(db, 'scores');
    const hasIsDemo = submissionColumns.includes('is_demo');

    const demoSubmissions = hasIsDemo
      ? count(db, 'SELECT COUNT(*) AS total FROM submissions WHERE is_demo = 1')
      : 0;
    const demoScores =
      hasIsDemo && tableExists(db, 'scores')
        ? count(
            db,
            'SELECT COUNT(*) AS total FROM scores WHERE submission_id IN (SELECT id FROM submissions WHERE is_demo = 1)',
          )
        : 0;
    const defaultScores = scoreColumns.includes('is_default')
      ? count(db, 'SELECT COUNT(*) AS total FROM scores WHERE is_default = 1')
      : 0;
    const hadScoreDefaults = tableExists(db, 'score_defaults');
    const hadVisibilityIndex = Boolean(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = ?")
        .get('idx_submissions_visibility'),
    );

    // migrate() menghapus baris demo + skor terkait, drop score_defaults & indeks lama,
    // lalu menambahkan kolom github_url & deployment_url bila belum ada.
    migrate(db);

    const remaining = {
      users: count(db, 'SELECT COUNT(*) AS total FROM users'),
      submissions: count(db, 'SELECT COUNT(*) AS total FROM submissions'),
      scores: count(db, 'SELECT COUNT(*) AS total FROM scores'),
    };
    const remainingDemo = tableColumns(db, 'submissions').includes('is_demo')
      ? count(db, 'SELECT COUNT(*) AS total FROM submissions WHERE is_demo = 1')
      : 0;
    const columns = tableColumns(db, 'submissions');

    if (demoSubmissions === 0 && demoScores === 0 && !hadScoreDefaults) {
      console.log('[cleanup] Tidak ada data demo yang tersisa untuk dihapus.');
    } else {
      console.log(
        `[cleanup] Data demo dihapus: ${demoSubmissions} karya, ${demoScores} penilaian (${defaultScores} di antaranya skor bawaan demo).`,
      );
      console.log(
        `[cleanup] Tabel score_defaults: ${hadScoreDefaults ? 'dihapus' : 'tidak ada'}; indeks idx_submissions_visibility: ${
          hadVisibilityIndex ? 'dihapus' : 'tidak ada'
        }.`,
      );
    }

    console.log(
      `[cleanup] Skema terbaru: kolom github_url=${columns.includes('github_url') ? 'ada' : 'TIDAK ADA'}, deployment_url=${
        columns.includes('deployment_url') ? 'ada' : 'TIDAK ADA'
      }.`,
    );
    console.log(
      `[cleanup] Sisa data: ${remaining.users} akun, ${remaining.submissions} karya, ${remaining.scores} penilaian, ${remainingDemo} baris demo.`,
    );
    console.log('[cleanup] Selesai. Akun admin & karya peserta asli tetap aman.');
  } finally {
    db.close();
  }
}

try {
  main();
} catch (error) {
  console.error(`[cleanup] Gagal: ${error.message}`);
  process.exitCode = 1;
}
