import crypto from 'node:crypto';

/** Nama kriteria penilaian beserta kolom database-nya. */
export const SCORE_COLUMN_BY_KEY = Object.freeze({
  liveDemo: 'live_demo',
  technical: 'technical',
  functionality: 'functionality',
  presentation: 'presentation',
  uiux: 'uiux',
});

export const SCORE_KEYS = Object.freeze(Object.keys(SCORE_COLUMN_BY_KEY));

function nowIso() {
  return new Date().toISOString();
}

function parseMembers(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/** Data akun yang aman dikirim ke klien (tanpa `password_hash`). */
export function toPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

/**
 * Data karya untuk endpoint publik.
 * `githubUrl` & `deploymentUrl` bernilai `null` untuk karya lama yang belum memiliki tautan.
 */
export function toPublicSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    members: parseMembers(row.members),
    institution: row.institution,
    youtubeId: row.youtube_id,
    youtubeUrl: row.youtube_url,
    githubUrl: row.github_url ?? null,
    deploymentUrl: row.deployment_url ?? null,
    createdAt: row.created_at,
  };
}

/** Data karya untuk dashboard admin: sama dengan publik + `updatedAt`. */
export function toAdminSubmission(row) {
  if (!row) return null;
  return {
    ...toPublicSubmission(row),
    updatedAt: row.updated_at ?? null,
  };
}

/** Penilaian: skor 5 kriteria, catatan, dan waktu penilaian (bentuk yang sama untuk publik & admin). */
export function toPublicScore(row) {
  if (!row) return null;
  return {
    submissionId: row.submission_id,
    scores: {
      liveDemo: row.live_demo,
      technical: row.technical,
      functionality: row.functionality,
      presentation: row.presentation,
      uiux: row.uiux,
    },
    note: row.note ?? '',
    updatedAt: row.updated_at,
  };
}

/**
 * Membuat lapisan akses data (repository) di atas koneksi SQLite.
 * Seluruh query memakai prepared statement dengan binding parameter (`?`)
 * sehingga aman dari SQL Injection.
 *
 * @param {import('better-sqlite3').Database} db
 */
export function createRepository(db) {
  // --------------------------------------------------------------------------
  //  Pengguna / admin
  // --------------------------------------------------------------------------
  function findUserByIdentifier(identifier) {
    return (
      db
        .prepare(
          `SELECT id, username, email, password_hash, role, created_at
             FROM users
            WHERE username = ? OR email = ?
            LIMIT 1`,
        )
        .get(identifier, identifier) ?? null
    );
  }

  function findUserById(id) {
    return (
      db
        .prepare(
          `SELECT id, username, email, password_hash, role, created_at
             FROM users
            WHERE id = ?`,
        )
        .get(id) ?? null
    );
  }

  function listUsers() {
    return db
      .prepare('SELECT id, username, email, role, created_at FROM users ORDER BY id ASC')
      .all()
      .map(toPublicUser);
  }

  function countUsers() {
    return db.prepare('SELECT COUNT(*) AS total FROM users').get().total;
  }

  function createUser({ username, email, passwordHash, role = 'admin' }) {
    const info = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(username, email, passwordHash, role, nowIso());
    return findUserById(Number(info.lastInsertRowid));
  }

  // --------------------------------------------------------------------------
  //  Pengaturan aplikasi (settings)
  // --------------------------------------------------------------------------
  function getSetting(key) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : null;
  }

  function setSetting(key, value) {
    db.prepare(
      `INSERT INTO settings (key, value)
       VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    ).run(key, String(value));
    return getSetting(key);
  }

  /** Status galeri publik; default tertutup bila baris pengaturan belum ada. */
  function isPublicGalleryEnabled() {
    return getSetting('public_gallery_enabled') === 'true';
  }

  function setPublicGalleryEnabled(enabled) {
    setSetting('public_gallery_enabled', enabled ? 'true' : 'false');
    return isPublicGalleryEnabled();
  }

  // --------------------------------------------------------------------------
  //  Karya (submissions)
  // --------------------------------------------------------------------------
  function countSubmissions() {
    return db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total;
  }

  function getSubmission(id) {
    const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    return row ? toAdminSubmission(row) : null;
  }

  function listPublicSubmissions() {
    return db
      .prepare('SELECT * FROM submissions ORDER BY created_at DESC, id DESC')
      .all()
      .map(toPublicSubmission);
  }

  function getPublicSubmission(id) {
    const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    return row ? toPublicSubmission(row) : null;
  }

  function listAdminSubmissions() {
    return db
      .prepare('SELECT * FROM submissions ORDER BY created_at DESC, id DESC')
      .all()
      .map(toAdminSubmission);
  }

  function createSubmission({
    id = `sub-${crypto.randomUUID()}`,
    members,
    institution,
    youtubeId,
    youtubeUrl,
    githubUrl = null,
    deploymentUrl = null,
    createdAt = nowIso(),
  }) {
    db.prepare(
      `INSERT INTO submissions
         (id, members, institution, youtube_id, youtube_url, github_url, deployment_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    ).run(
      id,
      JSON.stringify(members),
      institution,
      youtubeId,
      youtubeUrl,
      githubUrl ?? null,
      deploymentUrl ?? null,
      createdAt,
    );
    return getSubmission(id);
  }

  function updateSubmission(id, { members, institution, youtubeId, youtubeUrl, githubUrl, deploymentUrl }) {
    const info = db
      .prepare(
        `UPDATE submissions
            SET members = ?, institution = ?, youtube_id = ?, youtube_url = ?,
                github_url = ?, deployment_url = ?, updated_at = ?
          WHERE id = ?`,
      )
      .run(
        JSON.stringify(members),
        institution,
        youtubeId,
        youtubeUrl,
        githubUrl ?? null,
        deploymentUrl ?? null,
        nowIso(),
        id,
      );
    return info.changes > 0 ? getSubmission(id) : null;
  }

  function deleteSubmission(id) {
    return db.prepare('DELETE FROM submissions WHERE id = ?').run(id).changes > 0;
  }

  /** Hapus seluruh karya beserta penilaiannya (tabel scores dikosongkan lebih dulu agar aman tanpa FK). */
  const clearParticipants = db.transaction(() => {
    const removedScores = db.prepare('DELETE FROM scores').run().changes;
    const removed = db.prepare('DELETE FROM submissions').run().changes;
    return { removed, removedScores };
  });

  // --------------------------------------------------------------------------
  //  Penilaian (scores)
  // --------------------------------------------------------------------------
  function getScoreRow(submissionId) {
    return db.prepare('SELECT * FROM scores WHERE submission_id = ?').get(submissionId) ?? null;
  }

  function getPublicScore(submissionId) {
    const row = getScoreRow(submissionId);
    return row ? toPublicScore(row) : null;
  }

  function listPublicScores() {
    return db
      .prepare('SELECT * FROM scores ORDER BY updated_at DESC')
      .all()
      .map(toPublicScore);
  }

  function listAdminScores() {
    return db
      .prepare('SELECT * FROM scores ORDER BY updated_at DESC')
      .all()
      .map(toPublicScore);
  }

  function upsertScore(submissionId, { scores, note }, scoredBy = null) {
    db.prepare(
      `INSERT INTO scores
         (submission_id, live_demo, technical, functionality, presentation, uiux, note, scored_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (submission_id) DO UPDATE SET
         live_demo = excluded.live_demo,
         technical = excluded.technical,
         functionality = excluded.functionality,
         presentation = excluded.presentation,
         uiux = excluded.uiux,
         note = excluded.note,
         scored_by = excluded.scored_by,
         updated_at = excluded.updated_at`,
    ).run(
      submissionId,
      scores.liveDemo,
      scores.technical,
      scores.functionality,
      scores.presentation,
      scores.uiux,
      note,
      scoredBy,
      nowIso(),
    );
    return toPublicScore(getScoreRow(submissionId));
  }

  return {
    // Pengaturan
    getSetting,
    setSetting,
    isPublicGalleryEnabled,
    setPublicGalleryEnabled,
    // Pengguna
    findUserByIdentifier,
    findUserById,
    listUsers,
    countUsers,
    createUser,
    // Karya
    countSubmissions,
    listPublicSubmissions,
    getPublicSubmission,
    listAdminSubmissions,
    getSubmission,
    createSubmission,
    updateSubmission,
    deleteSubmission,
    clearParticipants,
    // Penilaian
    getPublicScore,
    listPublicScores,
    listAdminScores,
    upsertScore,
  };
}
