import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createTestConfig } from './helpers.js';
import { migrate, openDatabase } from '../db/index.js';
import { createRepository } from '../db/repository.js';
import { seedDatabase } from '../db/seed.js';

const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Daftar file .js produksi di folder server/ (tanpa folder tests). */
function listServerSourceFiles(dir = SERVER_ROOT) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'tests' || entry.name === 'node_modules') continue;
      files.push(...listServerSourceFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

function tableColumns(db, table) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((column) => column.name);
}

function tableExists(db, table) {
  return Boolean(
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(table),
  );
}

async function seedWith(envOverrides) {
  const config = createTestConfig(envOverrides);
  const db = openDatabase(':memory:');
  migrate(db);
  const result = await seedDatabase(db, config);
  return { db, result };
}

describe('seed hanya membuat akun admin (tanpa data dummy)', () => {
  it('membuat skema terbaru + akun admin saja; tidak ada karya, penilaian, atau tabel/kolom demo', async () => {
    const { db, result } = await seedWith();

    expect(result).toEqual({
      admin: {
        id: 1,
        username: 'admin',
        email: 'admin@padeco2026.id',
        role: 'admin',
        created: true,
      },
    });

    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(0);
    expect(tableExists(db, 'session_scores')).toBe(true);

    const submissionColumns = tableColumns(db, 'submissions');
    expect(submissionColumns).toEqual(
      expect.arrayContaining(['github_url', 'deployment_url', 'created_at', 'updated_at']),
    );
    expect(submissionColumns).not.toContain('is_demo');
    expect(submissionColumns).not.toContain('is_hidden');
    expect(tableColumns(db, 'scores')).not.toContain('is_default');
    expect(tableExists(db, 'score_defaults')).toBe(false);
    db.close();
  });

  it('mengabaikan SEED_DEMO_DATA meskipun masih disetel di environment', async () => {
    const { db, result } = await seedWith({ SEED_DEMO_DATA: 'true' });

    expect(result.admin.created).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(0);
    expect(tableExists(db, 'score_defaults')).toBe(false);
    db.close();
  });

  it('file data demo sudah dihapus dan tidak ada kode server yang merujuknya', () => {
    for (const name of ['demoSubmissions.js', 'demoScores.js']) {
      expect(fs.existsSync(path.join(SERVER_ROOT, 'db', name)), name).toBe(false);
    }

    const offenders = [];
    for (const file of listServerSourceFiles()) {
      const source = fs.readFileSync(file, 'utf8');
      if (/SEED_DEMO_DATA|demoDataEnabled|demoSubmissions\.js|demoScores\.js/.test(source)) {
        offenders.push(path.relative(SERVER_ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('tidak ada modul server yang mengimpor file dari luar folder server/ (mis. src/)', () => {
    const serverRootWithSep = `${SERVER_ROOT}${path.sep}`;
    const offenders = [];

    for (const file of listServerSourceFiles()) {
      const source = fs.readFileSync(file, 'utf8');
      for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g)) {
        const specifier = match[1];
        const resolved = path.resolve(path.dirname(file), specifier);
        if (!resolved.startsWith(serverRootWithSep)) {
          offenders.push(`${path.relative(SERVER_ROOT, file)} -> ${specifier}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('migrate idempoten pada database baru (dipanggil berulang tidak error & tidak menggandakan skema)', () => {
    const db = openDatabase(':memory:');
    migrate(db);
    expect(() => migrate(db)).not.toThrow();
    expect(() => migrate(db)).not.toThrow();

    const repo = createRepository(db);
    const created = repo.createSubmission({
      members: ['Tim Baru'],
      institution: 'SMAN 1 Cilegon',
      youtubeId: 'WhWc3b3KhnY',
      youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
      githubUrl: 'https://github.com/tim-baru/repo',
      deploymentUrl: 'https://tim-baru.vercel.app',
    });
    expect(created).toMatchObject({
      githubUrl: 'https://github.com/tim-baru/repo',
      deploymentUrl: 'https://tim-baru.vercel.app',
    });
    db.close();
  });
});

describe('migrasi database versi lama (masih ada data & skema demo)', () => {
  /** Skema lama sebelum fitur tautan & sebelum data demo dihapus. */
  const LEGACY_SCHEMA_SQL = `
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'juri')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE TABLE submissions (
      id TEXT PRIMARY KEY,
      members TEXT NOT NULL,
      institution TEXT NOT NULL,
      youtube_id TEXT NOT NULL,
      youtube_url TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );
    CREATE INDEX idx_submissions_visibility ON submissions (is_hidden, is_demo);
    CREATE TABLE scores (
      submission_id TEXT PRIMARY KEY REFERENCES submissions (id) ON DELETE CASCADE,
      live_demo INTEGER NOT NULL,
      technical INTEGER NOT NULL,
      functionality INTEGER NOT NULL,
      presentation INTEGER NOT NULL,
      uiux INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      scored_by INTEGER REFERENCES users (id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE score_defaults (
      submission_id TEXT PRIMARY KEY REFERENCES submissions (id) ON DELETE CASCADE,
      live_demo INTEGER NOT NULL,
      technical INTEGER NOT NULL,
      functionality INTEGER NOT NULL,
      presentation INTEGER NOT NULL,
      uiux INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
  `;

  function createLegacyDatabase() {
    const db = openDatabase(':memory:');
    db.exec(LEGACY_SCHEMA_SQL);

    db.prepare(
      `INSERT INTO users (username, email, password_hash, role, created_at)
       VALUES (?, ?, ?, 'admin', ?)`,
    ).run('admin', 'admin@padeco2026.id', '$2b$10$legacyhashlegacyhashlegacyhashlegacyhashlegacyhashle', '2026-12-01T00:00:00.000Z');

    const insertSub = db.prepare(
      `INSERT INTO submissions
         (id, members, institution, youtube_id, youtube_url, is_demo, is_hidden, created_at, updated_at)
       VALUES (?, ?, ?, 'WhWc3b3KhnY', 'https://www.youtube.com/watch?v=WhWc3b3KhnY', ?, ?, ?, NULL)`,
    );
    insertSub.run('sub-peserta', JSON.stringify(['Peserta Asli', 'Rekan']), 'SMAN 1 Cilegon', 0, 0, '2026-12-10T10:00:00.000Z');
    insertSub.run('sub-peserta-2', JSON.stringify(['Peserta Dua']), 'MAN 2 Serang', 0, 0, '2026-12-11T10:00:00.000Z');
    insertSub.run('demo-1', JSON.stringify(['Tim Contoh']), 'SMKN 1 Cilegon', 1, 0, '2026-12-19T19:00:00.000Z');
    insertSub.run('demo-2', JSON.stringify(['Tim Contoh Tersembunyi']), 'SMK Tersembunyi', 1, 1, '2026-12-18T19:00:00.000Z');

    const insertScore = db.prepare(
      `INSERT INTO scores
         (submission_id, live_demo, technical, functionality, presentation, uiux, note, is_default, scored_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    );
    insertScore.run('sub-peserta', 70, 71, 72, 73, 74, 'Penilaian peserta asli.', 0, '2026-12-12T10:00:00.000Z');
    insertScore.run('demo-1', 92, 88, 90, 87, 89, 'Skor bawaan demo.', 1, '2026-12-19T19:00:00.000Z');
    insertScore.run('demo-2', 60, 60, 60, 60, 60, 'Skor demo.', 0, '2026-12-18T19:00:00.000Z');

    db.prepare(
      `INSERT INTO score_defaults (submission_id, live_demo, technical, functionality, presentation, uiux, note, updated_at)
       VALUES ('demo-1', 92, 88, 90, 87, 89, 'Skor bawaan demo.', '2026-12-19T19:00:00.000Z')`,
    ).run();

    return db;
  }

  it('menambah kolom & tabel secara aditif, mem-backfill skor lama ke Sesi 2 tanpa menghapus data apa pun', () => {
    const db = createLegacyDatabase();
    migrate(db);

    // Kolom baru ada & data lama bernilai NULL.
    const columns = tableColumns(db, 'submissions');
    expect(columns).toEqual(expect.arrayContaining(['github_url', 'deployment_url']));
    const legacyRow = db.prepare('SELECT * FROM submissions WHERE id = ?').get('sub-peserta');
    expect(legacyRow.github_url).toBeNull();
    expect(legacyRow.deployment_url).toBeNull();

    // Migrasi non-destruktif: baris demo, skor lama, score_defaults, dan indeks lama tetap utuh.
    expect(db.prepare('SELECT id FROM submissions ORDER BY id').all().map((r) => r.id)).toEqual([
      'demo-1',
      'demo-2',
      'sub-peserta',
      'sub-peserta-2',
    ]);
    expect(db.prepare('SELECT submission_id FROM scores ORDER BY submission_id').all().map((r) => r.submission_id)).toEqual([
      'demo-1',
      'demo-2',
      'sub-peserta',
    ]);
    expect(db.prepare('SELECT live_demo FROM scores WHERE submission_id = ?').get('sub-peserta').live_demo).toBe(70);
    expect(db.prepare('SELECT COUNT(*) AS total FROM score_defaults').get().total).toBe(1);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_submissions_visibility'").get(),
    ).toBeTruthy();
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions WHERE is_demo = 1').get().total).toBe(2);
    expect(db.prepare('SELECT username FROM users').all()).toEqual([{ username: 'admin' }]);

    // Backfill ke session_scores sesi 2 (termasuk baris demo) dengan nilai, catatan, dan waktu asli.
    const sessionRows = db
      .prepare('SELECT * FROM session_scores ORDER BY submission_id')
      .all();
    expect(sessionRows).toHaveLength(3);
    expect(sessionRows.map((row) => [row.submission_id, row.session])).toEqual([
      ['demo-1', 2],
      ['demo-2', 2],
      ['sub-peserta', 2],
    ]);
    expect(sessionRows.find((row) => row.submission_id === 'sub-peserta')).toMatchObject({
      live_demo: 70,
      technical: 71,
      functionality: 72,
      presentation: 73,
      uiux: 74,
      note: 'Penilaian peserta asli.',
      scored_by: null,
      updated_at: '2026-12-12T10:00:00.000Z',
    });
    expect(sessionRows.find((row) => row.submission_id === 'demo-1')).toMatchObject({
      live_demo: 92,
      technical: 88,
      functionality: 90,
      presentation: 87,
      uiux: 89,
      note: 'Skor bawaan demo.',
      updated_at: '2026-12-19T19:00:00.000Z',
    });
    // Tidak ada baris Sesi 1 yang dibuat dari data lama.
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores WHERE session = 1').get().total).toBe(0);

    // Repository baru membaca data lama tanpa error (tautan null).
    const repo = createRepository(db);
    const publicList = repo.listPublicSubmissions();
    expect(publicList.find((item) => item.id === 'sub-peserta')).toMatchObject({
      githubUrl: null,
      deploymentUrl: null,
      members: ['Peserta Asli', 'Rekan'],
    });
    expect(repo.getPublicScore('sub-peserta')).toMatchObject({
      submissionId: 'sub-peserta',
      scores: { liveDemo: 70, technical: 71, functionality: 72, presentation: 73, uiux: 74 },
      note: 'Penilaian peserta asli.',
    });

    // Karya baru dengan tautan dapat disimpan di database hasil migrasi.
    const created = repo.createSubmission({
      members: ['Tim Baru'],
      institution: 'SMK Negeri 1 Cilegon',
      youtubeId: 'UXqq0ZvbOnk',
      youtubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
      githubUrl: 'https://github.com/tim-baru/repo',
      deploymentUrl: 'https://tim-baru.vercel.app',
    });
    expect(repo.getPublicSubmission(created.id)).toMatchObject({
      githubUrl: 'https://github.com/tim-baru/repo',
      deploymentUrl: 'https://tim-baru.vercel.app',
    });

    // Penilaian baru menulis ke session_scores (bukan menambah arsip `scores`).
    expect(() =>
      repo.upsertScore(created.id, { scores: { liveDemo: 80, technical: 80, functionality: 80, presentation: 80, uiux: 80 }, note: 'Oke.' }, 1),
    ).not.toThrow();
    expect(
      db.prepare('SELECT COUNT(*) AS total FROM session_scores WHERE submission_id = ? AND session = 2').get(created.id).total,
    ).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get(created.id).total).toBe(0);

    // Menjalankan migrate lagi aman & idempoten (tidak menggandakan baris / mengubah data).
    expect(() => migrate(db)).not.toThrow();
    expect(() => migrate(db)).not.toThrow();
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(5);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(4);
    expect(db.prepare('SELECT COUNT(*) AS total FROM score_defaults').get().total).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(1);

    db.close();
  });

  it('tidak mem-backfill baris skor lama yang tidak valid, tetapi baris arsipnya tetap dipertahankan', () => {
    const db = createLegacyDatabase();
    db.prepare(
      `INSERT INTO scores
         (submission_id, live_demo, technical, functionality, presentation, uiux, note, is_default, scored_by, updated_at)
       VALUES ('sub-peserta-2', 101, 70, 70, 70, 70, 'Skor korup.', 0, NULL, '2026-12-13T10:00:00.000Z')`,
    ).run();

    migrate(db);

    expect(
      db.prepare('SELECT COUNT(*) AS total FROM session_scores WHERE submission_id = ?').get('sub-peserta-2').total,
    ).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(4);
    expect(db.prepare('SELECT live_demo FROM scores WHERE submission_id = ?').get('sub-peserta-2').live_demo).toBe(101);

    const repo = createRepository(db);
    expect(repo.getPublicScore('sub-peserta-2')).toBeNull();
    expect(repo.getAdminScore('sub-peserta-2')).toBeNull();
    db.close();
  });

  it('seed setelah migrasi database lama hanya memastikan akun admin tanpa menyentuh karya & penilaian', async () => {
    const db = createLegacyDatabase();
    migrate(db);

    const config = createTestConfig();
    const result = await seedDatabase(db, config);
    expect(result.admin.created).toBe(false);
    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(1);
    expect(db.prepare('SELECT id FROM submissions ORDER BY id').all().map((r) => r.id)).toEqual([
      'demo-1',
      'demo-2',
      'sub-peserta',
      'sub-peserta-2',
    ]);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS total FROM score_defaults').get().total).toBe(1);
    db.close();
  });
});
