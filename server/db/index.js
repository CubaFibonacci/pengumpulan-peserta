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
 * Membuat tabel & indeks bila belum ada, memigrasikan database versi lama,
 * dan membersihkan sisa data demo (idempoten).
 *
 * Langkah migrasi untuk database lama:
 * 1. Tambah kolom `github_url` & `deployment_url` (nullable) bila belum ada.
 * 2. Hapus baris karya demo (`is_demo = 1`) beserta penilaiannya — data peserta
 *    dan akun admin tidak disentuh.
 * 3. Hapus tabel `score_defaults` dan indeks `idx_submissions_visibility` peninggalan fitur demo.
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

  const cleanupLegacyDemo = db.transaction(() => {
    if (submissionColumns.includes('is_demo')) {
      db.prepare(
        'DELETE FROM scores WHERE submission_id IN (SELECT id FROM submissions WHERE is_demo = 1)',
      ).run();
      db.prepare('DELETE FROM submissions WHERE is_demo = 1').run();
    }
    db.exec('DROP INDEX IF EXISTS idx_submissions_visibility');
    db.exec('DROP TABLE IF EXISTS score_defaults');
  });
  cleanupLegacyDemo();

  return db;
}
