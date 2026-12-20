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

/** Data karya untuk endpoint publik: tanpa kolom internal/tersembunyi. */
export function toPublicSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    members: parseMembers(row.members),
    institution: row.institution,
    youtubeId: row.youtube_id,
    youtubeUrl: row.youtube_url,
    createdAt: row.created_at,
    isDemo: Boolean(row.is_demo),
  };
}

/** Data karya untuk dashboard admin: termasuk status sembunyi. */
export function toAdminSubmission(row) {
  if (!row) return null;
  return {
    ...toPublicSubmission(row),
    isHidden: Boolean(row.is_hidden),
    updatedAt: row.updated_at ?? null,
  };
}

/** Penilaian untuk publik: skor 5 kriteria, catatan, dan waktu penilaian. */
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

/** Penilaian untuk admin: termasuk penanda apakah masih skor bawaan demo. */
export function toAdminScore(row) {
  if (!row) return null;
  return {
    ...toPublicScore(row),
    isDefault: Boolean(row.is_default),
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
  //  Karya (submissions)
  // --------------------------------------------------------------------------
  function getSubmission(id) {
    const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    return row ? toAdminSubmission(row) : null;
  }

  function listPublicSubmissions() {
    return db
      .prepare(
        `SELECT * FROM submissions
          WHERE is_hidden = 0
          ORDER BY created_at DESC, id DESC`,
      )
      .all()
      .map(toPublicSubmission);
  }

  function getPublicSubmission(id) {
    const row = db
      .prepare('SELECT * FROM submissions WHERE id = ? AND is_hidden = 0')
      .get(id);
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
    isDemo = false,
    createdAt = nowIso(),
  }) {
    db.prepare(
      `INSERT INTO submissions
         (id, members, institution, youtube_id, youtube_url, is_demo, is_hidden, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, NULL)`,
    ).run(
      id,
      JSON.stringify(members),
      institution,
      youtubeId,
      youtubeUrl,
      isDemo ? 1 : 0,
      createdAt,
    );
    return getSubmission(id);
  }

  function updateSubmission(id, { members, institution, youtubeId, youtubeUrl }) {
    const info = db
      .prepare(
        `UPDATE submissions
            SET members = ?, institution = ?, youtube_id = ?, youtube_url = ?, updated_at = ?
          WHERE id = ?`,
      )
      .run(JSON.stringify(members), institution, youtubeId, youtubeUrl, nowIso(), id);
    return info.changes > 0 ? getSubmission(id) : null;
  }

  function deleteSubmission(id) {
    return db.prepare('DELETE FROM submissions WHERE id = ?').run(id).changes > 0;
  }

  function setSubmissionHidden(id, hidden) {
    const info = db
      .prepare('UPDATE submissions SET is_hidden = ?, updated_at = ? WHERE id = ?')
      .run(hidden ? 1 : 0, nowIso(), id);
    return info.changes > 0;
  }

  function restoreAllDemos() {
    const info = db
      .prepare('UPDATE submissions SET is_hidden = 0, updated_at = ? WHERE is_demo = 1 AND is_hidden = 1')
      .run(nowIso());
    return info.changes;
  }

  /** Hapus seluruh karya peserta beserta penilaiannya; karya contoh tidak tersentuh. */
  const clearParticipants = db.transaction(() => {
    const removedScores = db
      .prepare(
        `SELECT COUNT(*) AS total
           FROM scores
          WHERE submission_id IN (SELECT id FROM submissions WHERE is_demo = 0)`,
      )
      .get().total;
    const removed = db.prepare('DELETE FROM submissions WHERE is_demo = 0').run().changes;
    return { removed, removedScores };
  });

  /**
   * Reset penuh: hapus karya peserta & penilaiannya, tampilkan kembali semua
   * karya contoh, dan pulihkan skor bawaan karya contoh dari `score_defaults`.
   */
  const resetAll = db.transaction(() => {
    const removedScores = db
      .prepare('SELECT COUNT(*) AS total FROM scores WHERE is_default = 0')
      .get().total;
    const restoredDemos = db
      .prepare('SELECT COUNT(*) AS total FROM submissions WHERE is_demo = 1 AND is_hidden = 1')
      .get().total;
    const removedSubmissions = db.prepare('DELETE FROM submissions WHERE is_demo = 0').run().changes;

    // Ganti seluruh skor karya contoh dengan nilai bawaannya.
    db.prepare('DELETE FROM scores').run();
    db.prepare(
      `INSERT INTO scores
         (submission_id, live_demo, technical, functionality, presentation, uiux, note, is_default, scored_by, updated_at)
       SELECT d.submission_id, d.live_demo, d.technical, d.functionality, d.presentation, d.uiux,
              d.note, 1, NULL, d.updated_at
         FROM score_defaults d
         INNER JOIN submissions s ON s.id = d.submission_id AND s.is_demo = 1`,
    ).run();
    db.prepare('UPDATE submissions SET is_hidden = 0, updated_at = ? WHERE is_demo = 1 AND is_hidden = 1').run(
      nowIso(),
    );

    return { removedSubmissions, restoredDemos, removedScores };
  });

  // --------------------------------------------------------------------------
  //  Penilaian (scores)
  // --------------------------------------------------------------------------
  function getScoreRow(submissionId) {
    return db.prepare('SELECT * FROM scores WHERE submission_id = ?').get(submissionId) ?? null;
  }

  function getPublicScore(submissionId) {
    const row = db
      .prepare(
        `SELECT sc.*
           FROM scores sc
           INNER JOIN submissions sub ON sub.id = sc.submission_id
          WHERE sc.submission_id = ? AND sub.is_hidden = 0`,
      )
      .get(submissionId);
    return row ? toPublicScore(row) : null;
  }

  function listPublicScores() {
    return db
      .prepare(
        `SELECT sc.*
           FROM scores sc
           INNER JOIN submissions sub ON sub.id = sc.submission_id
          WHERE sub.is_hidden = 0
          ORDER BY sc.updated_at DESC`,
      )
      .all()
      .map(toPublicScore);
  }

  function listAdminScores() {
    return db
      .prepare('SELECT * FROM scores ORDER BY updated_at DESC')
      .all()
      .map(toAdminScore);
  }

  function upsertScore(submissionId, { scores, note }, scoredBy = null) {
    db.prepare(
      `INSERT INTO scores
         (submission_id, live_demo, technical, functionality, presentation, uiux, note, is_default, scored_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT (submission_id) DO UPDATE SET
         live_demo = excluded.live_demo,
         technical = excluded.technical,
         functionality = excluded.functionality,
         presentation = excluded.presentation,
         uiux = excluded.uiux,
         note = excluded.note,
         is_default = 0,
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
    return toAdminScore(getScoreRow(submissionId));
  }

  return {
    // Pengguna
    findUserByIdentifier,
    findUserById,
    listUsers,
    countUsers,
    createUser,
    // Karya
    listPublicSubmissions,
    getPublicSubmission,
    listAdminSubmissions,
    getSubmission,
    createSubmission,
    updateSubmission,
    deleteSubmission,
    setSubmissionHidden,
    restoreAllDemos,
    clearParticipants,
    resetAll,
    // Penilaian
    getPublicScore,
    listPublicScores,
    listAdminScores,
    upsertScore,
  };
}
