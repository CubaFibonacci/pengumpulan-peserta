import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { PROJECT_ROOT } from '../config.js';

const SCHEMA_PATH = fileURLToPath(new URL('./schema.sql', import.meta.url));

/** Isi skema SQL (dibaca sekali saat modul dimuat). */
export const SCHEMA_SQL = fs.readFileSync(SCHEMA_PATH, 'utf8');

/**
 * Mengubah `DATABASE_URL` menjadi path berkas SQLite.
 * Mendukung `file:./data/padeco.db`, `file:///absolut/path.db`, path biasa, dan `:memory:`.
 *
 * @param {string} databaseUrl
 * @returns {string}
 */
export function resolveSqliteFilename(databaseUrl) {
  const raw = String(databaseUrl ?? '').trim();
  if (!raw || raw === ':memory:' || raw.startsWith('file::memory:')) return ':memory:';

  if (raw.startsWith('file://')) {
    return path.normalize(fileURLToPath(new URL(raw)));
  }

  let filePath = raw.startsWith('file:') ? raw.slice('file:'.length) : raw;
  const queryIndex = filePath.indexOf('?');
  if (queryIndex !== -1) filePath = filePath.slice(0, queryIndex);
  if (!filePath || filePath === ':memory:') return ':memory:';

  return path.isAbsolute(filePath) ? filePath : path.resolve(PROJECT_ROOT, filePath);
}

/**
 * Membuka koneksi SQLite dengan foreign key aktif dan WAL untuk berkas.
 * @param {string} databaseUrl
 */
export function openDatabase(databaseUrl) {
  const filename = resolveSqliteFilename(databaseUrl);

  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  if (filename !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }
  return db;
}

/**
 * Daftar nama kolom sebuah tabel (aman karena nama tabel selalu konstanta internal).
 * @param {import('better-sqlite3').Database} db
 * @param {string} table
 * @returns {string[]}
 */
function getTableColumns(db, table) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((column) => column.name);
}

/**
 * Membuat tabel & indeks bila belum ada, menambahkan kolom baru secara aditif,
 * dan mem-backfill penilaian lama ke sesi 2 tanpa menghapus data apa pun.
 * Aman & idempoten dipanggil berulang kali.
 *
 * Langkah migrasi untuk database lama:
 * 1. Tambah kolom `github_url` & `deployment_url` (nullable) bila belum ada.
 * 2. Tambah kolom status diskualifikasi (`disqualified`, `disqualified_reason`,
 *    `disqualified_at`, `disqualified_by`) bila belum ada. Bersifat aditif: baris
 *    peserta lama otomatis berstatus aktif (`disqualified = 0`) dan data tidak dihapus.
 * 3. Salin baris `scores` lama yang valid (lima kriteria bilangan bulat 0–100)
 *    ke `session_scores` sebagai sesi 2 dengan `INSERT OR IGNORE`. Baris demo,
 *    tabel `score_defaults`, indeks lama, dan data peserta TIDAK dihapus.
 *
 * @param {import('better-sqlite3').Database} db
 */
export function migrate(db) {
  db.exec(SCHEMA_SQL);

  const submissionColumns = getTableColumns(db, 'submissions');
  if (!submissionColumns.includes('github_url')) {
    db.exec('ALTER TABLE submissions ADD COLUMN github_url TEXT');
  }
  if (!submissionColumns.includes('deployment_url')) {
    db.exec('ALTER TABLE submissions ADD COLUMN deployment_url TEXT');
  }
  // Status diskualifikasi (DIS). SQLite tidak mendukung `ADD COLUMN IF NOT EXISTS`,
  // jadi keberadaan kolom diperiksa lebih dulu lewat PRAGMA table_info.
  if (!submissionColumns.includes('disqualified')) {
    db.exec('ALTER TABLE submissions ADD COLUMN disqualified INTEGER NOT NULL DEFAULT 0');
  }
  if (!submissionColumns.includes('disqualified_reason')) {
    db.exec('ALTER TABLE submissions ADD COLUMN disqualified_reason TEXT');
  }
  if (!submissionColumns.includes('disqualified_at')) {
    db.exec('ALTER TABLE submissions ADD COLUMN disqualified_at TEXT');
  }
  if (!submissionColumns.includes('disqualified_by')) {
    db.exec('ALTER TABLE submissions ADD COLUMN disqualified_by INTEGER');
  }

  // Backfill non-destruktif penilaian lama → sesi 2 (final). Hanya baris skor
  // valid yang disalin; baris `scores` asli tetap utuh sebagai arsip.
  const backfillLegacyScores = db.transaction(() => {
    db.prepare(
      `INSERT OR IGNORE INTO session_scores
         (submission_id, session, live_demo, technical, functionality, presentation, uiux, note, scored_by, updated_at)
       SELECT
         s.submission_id,
         2,
         s.live_demo,
         s.technical,
         s.functionality,
         s.presentation,
         s.uiux,
         COALESCE(s.note, ''),
         u.id,
         COALESCE(
           NULLIF(s.updated_at, ''),
           NULLIF(sub.updated_at, ''),
           sub.created_at,
           strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         )
       FROM scores s
       JOIN submissions sub ON sub.id = s.submission_id
       LEFT JOIN users u ON u.id = s.scored_by
       WHERE typeof(s.live_demo) = 'integer' AND s.live_demo BETWEEN 0 AND 100
         AND typeof(s.technical) = 'integer' AND s.technical BETWEEN 0 AND 100
         AND typeof(s.functionality) = 'integer' AND s.functionality BETWEEN 0 AND 100
         AND typeof(s.presentation) = 'integer' AND s.presentation BETWEEN 0 AND 100
         AND typeof(s.uiux) = 'integer' AND s.uiux BETWEEN 0 AND 100`,
    ).run();
  });
  backfillLegacyScores();

  return db;
}
