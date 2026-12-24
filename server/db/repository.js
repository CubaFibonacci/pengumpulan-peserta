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
 * `isDisqualified` menandai karya berstatus DIS (true) sehingga dapat ditandai/labelkan di
 * antarmuka publik. Untuk karya berstatus DIS, alasan asli `disqualifiedReason` (beserta
 * `disqualifiedAt`) ikut dikirim agar dapat ditampilkan transparan di halaman publik;
 * kolom audit internal `disqualifiedBy` (id pelaku) tetap TIDAK dikirim ke publik.
 */
export function toPublicSubmission(row) {
  if (!row) return null;
  const isDisqualified = row.disqualified === 1 || row.disqualified === true;
  return {
    id: row.id,
    members: parseMembers(row.members),
    institution: row.institution,
    youtubeId: row.youtube_id,
    youtubeUrl: row.youtube_url,
    githubUrl: row.github_url ?? null,
    deploymentUrl: row.deployment_url ?? null,
    isDisqualified,
    disqualifiedReason: isDisqualified ? row.disqualified_reason ?? null : null,
    disqualifiedAt: isDisqualified ? row.disqualified_at ?? null : null,
    createdAt: row.created_at,
  };
}

/**
 * Data karya untuk dashboard admin: sama dengan publik + `updatedAt` dan jejak audit
 * diskualifikasi (`disqualifiedReason`, `disqualifiedAt`, `disqualifiedBy`).
 */
export function toAdminSubmission(row) {
  if (!row) return null;
  return {
    ...toPublicSubmission(row),
    updatedAt: row.updated_at ?? null,
    disqualifiedReason: row.disqualified_reason ?? null,
    disqualifiedAt: row.disqualified_at ?? null,
    disqualifiedBy: row.disqualified_by ?? null,
  };
}

/** Urutan kriteria per sesi (disamakan dengan `src/utils/scoring.js`). */
const SESSION1_SCORE_KEYS = Object.freeze(['liveDemo', 'functionality', 'uiux']);
const SESSION2_SCORE_KEYS = SCORE_KEYS;

function isValidCriterionValue(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

function isValidLegacyScoreRow(row) {
  return Boolean(
    row &&
      isValidCriterionValue(row.live_demo) &&
      isValidCriterionValue(row.technical) &&
      isValidCriterionValue(row.functionality) &&
      isValidCriterionValue(row.presentation) &&
      isValidCriterionValue(row.uiux),
  );
}

/** Data penilaian untuk endpoint publik: 5 kriteria Sesi 2 (final) + catatan. */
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

/** Skor Sesi 1 (Kurasi) valid bila tiga kriteria-nya bilangan bulat 0–100. */
function isValidSession1Scores(scores) {
  return Boolean(
    scores &&
      isValidCriterionValue(scores.liveDemo) &&
      isValidCriterionValue(scores.functionality) &&
      isValidCriterionValue(scores.uiux),
  );
}

/** Skor Sesi 2 (Final) valid bila lima kriteria-nya bilangan bulat 0–100. */
function isValidSession2Scores(scores) {
  return Boolean(
    scores &&
      isValidCriterionValue(scores.liveDemo) &&
      isValidCriterionValue(scores.technical) &&
      isValidCriterionValue(scores.functionality) &&
      isValidCriterionValue(scores.presentation) &&
      isValidCriterionValue(scores.uiux),
  );
}

/** Skor Sesi 1 (Kurasi) berskala 0–100: `(liveDemo×30 + functionality×20 + uiux×10) / 60`. */
function calculateSession1ScoreFromScores(scores) {
  if (!isValidSession1Scores(scores)) return null;
  return (scores.liveDemo * 30 + scores.functionality * 20 + scores.uiux * 10) / 60;
}

/** Skor Final Sesi 2 berskala 0–100 dari lima kriteria berbobot (total bobot 100). */
function calculateFinalScoreFromScores(scores) {
  if (!isValidSession2Scores(scores)) return null;
  return (
    (scores.liveDemo * 30 +
      scores.functionality * 20 +
      scores.uiux * 10 +
      scores.technical * 25 +
      scores.presentation * 15) /
    100
  );
}

/** Ambil tiga kriteria Sesi 1 dari baris `session_scores` (mis. `technical`/`presentation` NULL). */
function pickSession1Scores(row) {
  if (!row) return null;
  return { liveDemo: row.live_demo, functionality: row.functionality, uiux: row.uiux };
}

/** Ambil lima kriteria Sesi 2 dari baris `session_scores`/arsip `scores`. */
function pickSession2Scores(row) {
  if (!row) return null;
  return {
    liveDemo: row.live_demo,
    technical: row.technical,
    functionality: row.functionality,
    presentation: row.presentation,
    uiux: row.uiux,
  };
}

/**
 * Data penilaian publik **satu karya** dengan status tiga kondisi yang jelas:
 * - `'final'`    → Sesi 2 sudah ada → memuat skor akhir 5 kriteria + catatan juri.
 * - `'session1'` → baru Sesi 1 (Kurasi) → memuat `session1` (skor 3 kriteria + skor).
 * - tidak ada keduanya → fungsi mengembalikan `null` (publik menampilkan "Belum Dinilai").
 *
 * Field lama `scores`/`note`/`updatedAt` tetap dipertahankan (berisi skor Final Sesi 2)
 * agar kompatibel mundur. Catatan Sesi 1 **tidak** pernah dikirim ke publik.
 *
 * @param {string} submissionId
 * @param {object | null} session1Row
 * @param {object | null} session2Row
 * @param {object | null} legacyRow baris arsip `scores` (fallback Sesi 2)
 */
export function toPublicScoreDetail(submissionId, session1Row, session2Row, legacyRow) {
  const session1Scores = pickSession1Scores(session1Row);
  const hasSession1 = isValidSession1Scores(session1Scores);

  const session2Scores = isValidSession2Scores(pickSession2Scores(session2Row))
    ? pickSession2Scores(session2Row)
    : null;
  const legacyScores = isValidLegacyScoreRow(legacyRow) ? pickSession2Scores(legacyRow) : null;
  const finalScores = session2Scores ?? legacyScores;
  const hasFinal = Boolean(finalScores);

  if (!hasSession1 && !hasFinal) return null;

  const finalNote = session2Scores ? session2Row?.note ?? '' : legacyScores ? legacyRow?.note ?? '' : '';
  const finalUpdatedAt = session2Scores
    ? session2Row?.updated_at ?? null
    : legacyScores
      ? legacyRow?.updated_at ?? null
      : null;

  return {
    submissionId,
    status: hasFinal ? 'final' : 'session1',
    // Bentuk lama yang kompatibel: skor Final Sesi 2 (lima kriteria) + catatan + waktu ubah.
    scores: hasFinal ? { ...finalScores } : null,
    note: hasFinal ? finalNote : '',
    updatedAt: finalUpdatedAt ?? session1Row?.updated_at ?? null,
    // Entri Sesi 1 (Kurasi): hanya skor & waktu; catatan Sesi 1 bersifat internal admin.
    session1: hasSession1
      ? {
          scores: { ...session1Scores },
          score: calculateSession1ScoreFromScores(session1Scores),
          updatedAt: session1Row?.updated_at ?? null,
        }
      : null,
    // Entri Final Sesi 2 lengkap (lima kriteria berbobot + catatan juri).
    session2: hasFinal
      ? {
          scores: { ...finalScores },
          note: finalNote,
          score: calculateFinalScoreFromScores(finalScores),
          updatedAt: finalUpdatedAt,
        }
      : null,
  };
}

/**
 * Bentuk satu entri sesi pada respons admin: `{ scores, note, updatedAt }`.
 * Sesi 1 hanya memuat 3 kriteria; sesi 2 memuat 5 kriteria.
 */
function toSessionEntry(row, session) {
  if (!row) return null;
  const keys = session === 1 ? SESSION1_SCORE_KEYS : SESSION2_SCORE_KEYS;
  const columnByKey = SCORE_COLUMN_BY_KEY;
  const scores = {};
  for (const key of keys) {
    scores[key] = row[columnByKey[key]];
  }
  return {
    scores,
    note: row.note ?? '',
    updatedAt: row.updated_at,
  };
}

/** Menggabungkan baris sesi 1, sesi 2, dan fallback legacy menjadi bentuk admin. */
export function toAdminScore(submissionId, session1Row, session2Row, legacyRow) {
  const session1 = session1Row ? toSessionEntry(session1Row, 1) : null;
  let session2 = session2Row ? toSessionEntry(session2Row, 2) : null;
  if (!session2 && isValidLegacyScoreRow(legacyRow)) {
    session2 = toSessionEntry(legacyRow, 2);
  }
  if (!session1 && !session2) return null;

  const updatedAt =
    [session1?.updatedAt, session2?.updatedAt]
      .filter(Boolean)
      .sort()
      .at(-1) ?? null;

  return { submissionId, session1, session2, updatedAt };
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

  /** Status publikasi leaderboard; default tertutup agar peringkat tidak bocor. */
  function isLeaderboardPublished() {
    return getSetting('leaderboard_published') === 'true';
  }

  function setLeaderboardPublished(published) {
    setSetting('leaderboard_published', published ? 'true' : 'false');
    return isLeaderboardPublished();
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

  /** Hapus karya beserta penilaian kedua sesi & arsip skor lama (dalam satu transaksi). */
  const deleteSubmission = db.transaction((id) => {
    db.prepare('DELETE FROM session_scores WHERE submission_id = ?').run(id);
    db.prepare('DELETE FROM scores WHERE submission_id = ?').run(id);
    return db.prepare('DELETE FROM submissions WHERE id = ?').run(id).changes > 0;
  });

  /**
   * Hapus seluruh karya beserta penilaiannya. `removedScores` menghitung jumlah
   * karya berpenilaian (gabungan unik `session_scores` dan arsip `scores`).
   */
  const clearParticipants = db.transaction(() => {
    const removedScores = db
      .prepare(
        `SELECT COUNT(*) AS total FROM (
           SELECT submission_id FROM session_scores
           UNION
           SELECT submission_id FROM scores
         )`,
      )
      .get().total;
    db.prepare('DELETE FROM session_scores').run();
    db.prepare('DELETE FROM scores').run();
    const removed = db.prepare('DELETE FROM submissions').run().changes;
    return { removed, removedScores };
  });

  // --------------------------------------------------------------------------
  //  Diskualifikasi (DIS) — flag status + audit trail, TANPA menghapus data
  // --------------------------------------------------------------------------
  /**
   * Menandai karya sebagai didiskualifikasi (DIS). Hanya mengubah kolom status
   * & audit (`disqualified*`); baris karya, penilaian, dan seluruh data peserta
   * TIDAK dihapus atau ditimpa. `changed` false bila karya sudah berstatus DIS
   * atau tidak ditemukan (audit keputusan lama tetap dipertahankan).
   *
   * @param {string} id
   * @param {{ reason: string, by?: number | null, at?: string }} params
   */
  function disqualifySubmission(id, { reason, by = null, at = nowIso() } = {}) {
    const info = db
      .prepare(
        `UPDATE submissions
            SET disqualified = 1, disqualified_reason = ?, disqualified_at = ?, disqualified_by = ?
          WHERE id = ? AND disqualified = 0`,
      )
      .run(reason, at, by, id);
    return { changed: info.changes > 0, submission: getSubmission(id) };
  }

  /**
   * Mengembalikan karya yang berstatus DIS menjadi aktif (membatalkan diskualifikasi).
   * Hanya membersihkan kolom status & audit; data karya, penilaian, dan jejak lain
   * tetap utuh. `changed` false bila karya tidak ada atau memang tidak sedang DIS.
   *
   * @param {string} id
   */
  function reinstateSubmission(id) {
    const info = db
      .prepare(
        `UPDATE submissions
            SET disqualified = 0, disqualified_reason = NULL, disqualified_at = NULL, disqualified_by = NULL
          WHERE id = ? AND disqualified = 1`,
      )
      .run(id);
    return { changed: info.changes > 0, submission: getSubmission(id) };
  }

  // --------------------------------------------------------------------------
  //  Penilaian (session_scores + fallback arsip scores)
  // --------------------------------------------------------------------------
  function getSessionScoreRow(submissionId, session) {
    return (
      db
        .prepare('SELECT * FROM session_scores WHERE submission_id = ? AND session = ?')
        .get(submissionId, session) ?? null
    );
  }

  function getLegacyScoreRow(submissionId) {
    return db.prepare('SELECT * FROM scores WHERE submission_id = ?').get(submissionId) ?? null;
  }

  /**
   * Penilaian publik satu karya dengan status tiga kondisi (`null` bila belum dinilai).
   * Memuat Sesi 1 (Kurasi) maupun Final Sesi 2 (fallback arsip `scores`) sehingga UI
   * detail publik dapat membedakan "Belum Dinilai" / "Sesi 1 Selesai" / "Final Selesai".
   * Catatan Sesi 1 bersifat internal admin dan tidak pernah dikirim.
   */
  function getPublicScore(submissionId) {
    return toPublicScoreDetail(
      submissionId,
      getSessionScoreRow(submissionId, 1),
      getSessionScoreRow(submissionId, 2),
      getLegacyScoreRow(submissionId),
    );
  }

  function listPublicScores() {
    const session2Rows = db
      .prepare("SELECT * FROM session_scores WHERE session = 2 ORDER BY updated_at DESC")
      .all()
      .map(toPublicScore);
    const legacyRows = db
      .prepare(
        `SELECT s.* FROM scores s
          WHERE NOT EXISTS (
            SELECT 1 FROM session_scores ss
             WHERE ss.submission_id = s.submission_id AND ss.session = 2
          )`,
      )
      .all()
      .filter(isValidLegacyScoreRow)
      .map(toPublicScore);
    return [...session2Rows, ...legacyRows].sort((a, b) =>
      String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')),
    );
  }

  /**
   * Daftar penilaian publik lengkap (Sesi 1 Kurasi & Final Sesi 2) tanpa
   * catatan internal Sesi 1 maupun kolom audit `scored_by`. Dipakai oleh
   * `GET /api/leaderboard` agar peserta yang baru dinilai Sesi 1 tetap
   * menampilkan skor Sesi 1 dan status `'session1'`.
   */
  function listPublicScoreDetails() {
    const bySubmission = new Map();
    const ensure = (submissionId) => {
      let entry = bySubmission.get(submissionId);
      if (!entry) {
        entry = { session1: null, session2: null, legacy: null };
        bySubmission.set(submissionId, entry);
      }
      return entry;
    };

    for (const row of db.prepare('SELECT * FROM session_scores').all()) {
      const entry = ensure(row.submission_id);
      if (row.session === 1) entry.session1 = row;
      else if (row.session === 2) entry.session2 = row;
    }
    for (const row of db.prepare('SELECT * FROM scores').all()) {
      ensure(row.submission_id).legacy = row;
    }

    const records = [];
    for (const [submissionId, entry] of bySubmission) {
      const record = toPublicScoreDetail(submissionId, entry.session1, entry.session2, entry.legacy);
      if (record) records.push(record);
    }
    return records.sort((a, b) =>
      String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')),
    );
  }

  /** Penilaian lengkap untuk admin: sesi 1, sesi 2, dan fallback skor lama. */
  function getAdminScore(submissionId) {
    return toAdminScore(
      submissionId,
      getSessionScoreRow(submissionId, 1),
      getSessionScoreRow(submissionId, 2),
      getLegacyScoreRow(submissionId),
    );
  }

  function listAdminScores() {
    const bySubmission = new Map();
    const ensure = (submissionId) => {
      let entry = bySubmission.get(submissionId);
      if (!entry) {
        entry = { session1: null, session2: null, legacy: null };
        bySubmission.set(submissionId, entry);
      }
      return entry;
    };

    for (const row of db.prepare('SELECT * FROM session_scores').all()) {
      const entry = ensure(row.submission_id);
      if (row.session === 1) entry.session1 = row;
      else if (row.session === 2) entry.session2 = row;
    }
    for (const row of db.prepare('SELECT * FROM scores').all()) {
      ensure(row.submission_id).legacy = row;
    }

    const records = [];
    for (const [submissionId, entry] of bySubmission) {
      const record = toAdminScore(submissionId, entry.session1, entry.session2, entry.legacy);
      if (record) records.push(record);
    }
    return records.sort((a, b) =>
      String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')),
    );
  }

  function writeSessionScore(submissionId, session, { scores, note }, scoredBy) {
    const isSession1 = session === 1;
    db.prepare(
      `INSERT INTO session_scores
         (submission_id, session, live_demo, technical, functionality, presentation, uiux, note, scored_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (submission_id, session) DO UPDATE SET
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
      session,
      scores.liveDemo,
      isSession1 ? null : scores.technical,
      scores.functionality,
      isSession1 ? null : scores.presentation,
      scores.uiux,
      note ?? '',
      scoredBy,
      nowIso(),
    );
  }

  /** Simpan satu sesi penilaian (1 = kurasi, 2 = final) lalu kembalikan bentuk admin. */
  function upsertSessionScore(submissionId, session, payload, scoredBy = null) {
    writeSessionScore(submissionId, session, payload, scoredBy);
    return getAdminScore(submissionId);
  }

  /**
   * Wrapper kompatibilitas untuk payload 5 kriteria lama: menulis ke Sesi 2
   * dan mengembalikan bentuk skor publik (tanpa menyalin ke tabel `scores`).
   */
  function upsertScore(submissionId, payload, scoredBy = null) {
    writeSessionScore(submissionId, 2, payload, scoredBy);
    return getPublicScore(submissionId);
  }

  return {
    // Pengaturan
    getSetting,
    setSetting,
    isPublicGalleryEnabled,
    setPublicGalleryEnabled,
    isLeaderboardPublished,
    setLeaderboardPublished,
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
    disqualifySubmission,
    reinstateSubmission,
    // Penilaian
    getPublicScore,
    listPublicScores,
    listPublicScoreDetails,
    getAdminScore,
    listAdminScores,
    upsertSessionScore,
    upsertScore,
  };
}
