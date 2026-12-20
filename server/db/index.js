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
 * Membuat tabel & indeks bila belum ada (idempoten).
 * @param {import('better-sqlite3').Database} db
 */
export function migrate(db) {
  db.exec(SCHEMA_SQL);
  return db;
}
