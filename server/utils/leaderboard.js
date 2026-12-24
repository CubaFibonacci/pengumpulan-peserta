import { SESSION1_CRITERIA_KEYS, SESSION2_CRITERIA_KEYS } from './validation.js';

/**
 * Perhitungan & pemeringkatan Leaderboard PADECO 2026 (mandiri di sisi server,
 * tidak mengimpor kode dari `src/`).
 *
 * Aturan peringkat:
 * - Skor tertinggi lebih dulu: Final (Sesi 2) untuk mode `final`, atau Sesi 1
 *   (Kurasi) untuk mode `session1`.
 * - Tie-breaker deterministik: skor kriteria `Demonstrasi Live & Eksekusi Agen AI`
 *   (`liveDemo`) tertinggi, lalu waktu unggah paling awal (`createdAt`), lalu ID.
 * - Peserta berstatus `Final Selesai` diutamakan untuk peringkat akhir; peserta
 *   yang belum lengkap tetap disertakan dengan `rank: null` dan statusnya.
 */

export const LEADERBOARD_MODES = Object.freeze(['final', 'session1']);

export const SESSION1_WEIGHTS = Object.freeze({
  liveDemo: 30,
  functionality: 20,
  uiux: 10,
});

export const SESSION2_WEIGHTS = Object.freeze({
  liveDemo: 30,
  functionality: 20,
  uiux: 10,
  technical: 25,
  presentation: 15,
});

export const SESSION1_MAX_WEIGHT = 60;
export const SESSION2_MAX_WEIGHT = 100;

function isValidScoreValue(value) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isValidScoreSet(scores, keys) {
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) return false;
  return keys.every((key) => isValidScoreValue(scores[key]));
}

/**
 * Normalisasi mode leaderboard dari query string/opsi UI.
 * Hanya `'session1'` yang dipetakan ke mode Sesi 1; nilai lain menjadi `'final'`.
 *
 * @param {unknown} mode
 * @returns {'final' | 'session1'}
 */
export function normalizeLeaderboardMode(mode) {
  const text = typeof mode === 'string' ? mode.trim().toLowerCase() : '';
  if (text === 'session1' || text === 'sesi1' || text === 'sesi-1' || text === '1') {
    return 'session1';
  }
  return 'final';
}

/**
 * Nilai mentah berbobot Sesi 1 (integer 0–6000):
 * `liveDemo×30 + functionality×20 + uiux×10`.
 *
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {number | null}
 */
export function calculateSession1Raw(scores) {
  if (!isValidScoreSet(scores, SESSION1_CRITERIA_KEYS)) return null;
  return (
    scores.liveDemo * SESSION1_WEIGHTS.liveDemo +
    scores.functionality * SESSION1_WEIGHTS.functionality +
    scores.uiux * SESSION1_WEIGHTS.uiux
  );
}

/**
 * Nilai mentah berbobot Sesi 2 (integer 0–10000):
 * `liveDemo×30 + functionality×20 + uiux×10 + technical×25 + presentation×15`.
 *
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {number | null}
 */
export function calculateFinalRaw(scores) {
  if (!isValidScoreSet(scores, SESSION2_CRITERIA_KEYS)) return null;
  return (
    scores.liveDemo * SESSION2_WEIGHTS.liveDemo +
    scores.functionality * SESSION2_WEIGHTS.functionality +
    scores.uiux * SESSION2_WEIGHTS.uiux +
    scores.technical * SESSION2_WEIGHTS.technical +
    scores.presentation * SESSION2_WEIGHTS.presentation
  );
}

/**
 * Skor Sesi 1 (Kurasi) skala 0–100: raw / 60.
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {number | null}
 */
export function calculateSession1Score(scores) {
  const raw = calculateSession1Raw(scores);
  return raw === null ? null : raw / SESSION1_MAX_WEIGHT;
}

/**
 * Skor Final Sesi 2 skala 0–100: raw / 100.
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {number | null}
 */
export function calculateFinalScore(scores) {
  const raw = calculateFinalRaw(scores);
  return raw === null ? null : raw / SESSION2_MAX_WEIGHT;
}

function normalizeSessionEntry(entry, keys) {
  if (!entry || typeof entry !== 'object') return null;
  if (!isValidScoreSet(entry.scores, keys)) return null;
  return entry;
}

/**
 * Menormalkan record penilaian menjadi `{ session1, session2 }` yang valid.
 * Menerima bentuk admin `{ session1, session2 }` maupun record legacy
 * `{ scores, note }` (dianggap sebagai Sesi 2 / Final).
 */
function normalizeScoreRecord(record) {
  if (!record || typeof record !== 'object') return { session1: null, session2: null };

  let session1 = normalizeSessionEntry(record.session1, SESSION1_CRITERIA_KEYS);
  let session2 = normalizeSessionEntry(record.session2, SESSION2_CRITERIA_KEYS);

  if (!session1 && !session2 && record.scores !== undefined) {
    session2 = normalizeSessionEntry(
      { scores: record.scores, note: record.note, updatedAt: record.updatedAt },
      SESSION2_CRITERIA_KEYS,
    );
  }

  return { session1, session2 };
}

function buildSessionDetail(entry, scores, raw, maxWeight, score) {
  if (!entry || raw === null) return null;
  return {
    scores,
    weighted: raw / 100,
    maxWeight,
    score,
    note: typeof entry.note === 'string' ? entry.note : '',
    updatedAt: entry.updatedAt ?? null,
  };
}

function copyScores(scores, keys) {
  const copy = {};
  for (const key of keys) copy[key] = scores[key];
  return copy;
}

function makeInternalEntry(submission, record) {
  const { session1, session2 } = normalizeScoreRecord(record);
  const session1Raw = session1 ? calculateSession1Raw(session1.scores) : null;
  const session2Raw = session2 ? calculateFinalRaw(session2.scores) : null;
  const session1Score = session1Raw === null ? null : session1Raw / SESSION1_MAX_WEIGHT;
  const finalScore = session2Raw === null ? null : session2Raw / SESSION2_MAX_WEIGHT;
  const status = session2Raw !== null ? 'final' : session1Raw !== null ? 'session1' : 'unscored';

  const members = Array.isArray(submission?.members) ? submission.members.map(String) : [];
  const isDisqualified = submission?.isDisqualified === true || submission?.disqualified === 1;

  return {
    session1Raw,
    session2Raw,
    base: {
      submissionId: submission?.id ?? '',
      members,
      leadName: members[0] ?? '',
      institution: submission?.institution ?? '',
      createdAt: submission?.createdAt ?? '',
      updatedAt: submission?.updatedAt ?? null,
      status,
      // Peserta berstatus DIS tidak ikut diperingkat (rank null) namun tetap
      // disertakan di rekap admin dengan label & alasan agar transparan saat audit.
      isDisqualified,
      disqualifiedReason: isDisqualified
        ? submission?.disqualifiedReason ?? null
        : null,
      disqualifiedAt: isDisqualified ? submission?.disqualifiedAt ?? null : null,
      session1:
        session1Raw === null
          ? null
          : buildSessionDetail(
              session1,
              copyScores(session1.scores, SESSION1_CRITERIA_KEYS),
              session1Raw,
              SESSION1_MAX_WEIGHT,
              session1Score,
            ),
      session2:
        session2Raw === null
          ? null
          : buildSessionDetail(
              session2,
              copyScores(session2.scores, SESSION2_CRITERIA_KEYS),
              session2Raw,
              SESSION2_MAX_WEIGHT,
              finalScore,
            ),
      session1Score,
      finalScore,
      liveDemoSession1: session1Raw === null ? null : session1.scores.liveDemo,
      liveDemoFinal: session2Raw === null ? null : session2.scores.liveDemo,
    },
  };
}

function toTimestamp(value) {
  const ms = Date.parse(typeof value === 'string' ? value : '');
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

function compareEarliestSubmit(a, b) {
  const timeA = toTimestamp(a.createdAt);
  const timeB = toTimestamp(b.createdAt);
  if (timeA !== timeB) return timeA < timeB ? -1 : 1;
  if (a.submissionId === b.submissionId) return 0;
  return a.submissionId < b.submissionId ? -1 : 1;
}

function getRankCategory(entry, mode) {
  if (mode === 'session1') {
    if (entry.session1Raw !== null) return 0;
    if (entry.session2Raw !== null) return 1;
    return 2;
  }
  if (entry.session2Raw !== null) return 0;
  if (entry.session1Raw !== null) return 1;
  return 2;
}

function compareInternalEntries(a, b, mode) {
  const categoryA = getRankCategory(a, mode);
  const categoryB = getRankCategory(b, mode);
  if (categoryA !== categoryB) return categoryA - categoryB;

  if (mode === 'session1') {
    if (categoryA === 0) {
      const rawDiff = b.session1Raw - a.session1Raw;
      if (rawDiff !== 0) return rawDiff;
      const liveDiff = b.base.liveDemoSession1 - a.base.liveDemoSession1;
      if (liveDiff !== 0) return liveDiff;
    }
  } else if (mode === 'final') {
    if (categoryA === 0) {
      const rawDiff = b.session2Raw - a.session2Raw;
      if (rawDiff !== 0) return rawDiff;
      const liveDiff = b.base.liveDemoFinal - a.base.liveDemoFinal;
      if (liveDiff !== 0) return liveDiff;
    } else if (categoryA === 1) {
      const rawDiff = b.session1Raw - a.session1Raw;
      if (rawDiff !== 0) return rawDiff;
      const liveDiff = b.base.liveDemoSession1 - a.base.liveDemoSession1;
      if (liveDiff !== 0) return liveDiff;
    }
  }

  return compareEarliestSubmit(a.base, b.base);
}

function rankInternalEntries(internalEntries, mode) {
  const normalizedMode = normalizeLeaderboardMode(mode);
  const sorted = [...internalEntries].sort((a, b) => compareInternalEntries(a, b, normalizedMode));
  let nextRank = 1;

  return sorted.map((item) => {
    // Peserta DIS dikecualikan dari peringkat (rank null) dan tidak pernah
    // menjadi kandidat juara, baik di mode final maupun Sesi 1.
    const rank =
      !item.base.isDisqualified && getRankCategory(item, normalizedMode) === 0 ? nextRank++ : null;
    return { ...item.base, rank, rankingMode: normalizedMode };
  });
}

/**
 * Membuat daftar peserta berperingkat untuk dashboard admin (lengkap dengan
 * rincian kedua sesi, catatan internal, dan tie-breaker).
 *
 * @param {Array<object>} submissions
 * @param {Array<object>} scoreRecords
 * @param {'final' | 'session1'} [mode]
 * @returns {Array<object>}
 */
export function buildLeaderboardEntries(submissions, scoreRecords, mode = 'final') {
  const scoreById = new Map();
  for (const record of scoreRecords ?? []) {
    if (record && typeof record.submissionId === 'string') {
      scoreById.set(record.submissionId, record);
    }
  }

  const internal = (Array.isArray(submissions) ? submissions : []).map((submission) =>
    makeInternalEntry(submission, scoreById.get(submission.id) ?? null),
  );
  return rankInternalEntries(internal, mode);
}

/**
 * Ringkasan statistik leaderboard.
 *
 * @param {Array<object>} entries
 */
export function summarizeLeaderboard(entries) {
  const list = Array.isArray(entries) ? entries : [];
  let finalCount = 0;
  let session1DoneCount = 0;
  let session1OnlyCount = 0;
  let unscoredCount = 0;
  let rankedCount = 0;
  let disqualifiedCount = 0;
  let finalSum = 0;
  let session1Sum = 0;

  for (const entry of list) {
    if (entry.isDisqualified) disqualifiedCount += 1;
    if (entry.status === 'final') finalCount += 1;
    if (entry.session1) {
      session1DoneCount += 1;
      if (typeof entry.session1Score === 'number') session1Sum += entry.session1Score;
    }
    if (entry.session1 && entry.status !== 'final') session1OnlyCount += 1;
    if (entry.status === 'unscored') unscoredCount += 1;
    if (entry.rank !== null && entry.rank !== undefined) rankedCount += 1;
    if (typeof entry.finalScore === 'number') finalSum += entry.finalScore;
  }

  const total = list.length;
  return {
    total,
    rankedCount,
    disqualifiedCount,
    finalCount,
    session1DoneCount,
    session1OnlyCount,
    unscoredCount,
    finalAverage: finalCount > 0 ? finalSum / finalCount : null,
    session1Average: session1DoneCount > 0 ? session1Sum / session1DoneCount : null,
    completionRate: total > 0 ? Math.round((finalCount / total) * 100) : 0,
  };
}

/**
 * Data leaderboard lengkap untuk endpoint admin.
 *
 * @param {{ submissions?: Array<object>, scoreRecords?: Array<object>, mode?: string, generatedAt?: string }} [options]
 */
export function buildAdminLeaderboard({
  submissions = [],
  scoreRecords = [],
  mode = 'final',
  generatedAt = new Date().toISOString(),
} = {}) {
  const normalizedMode = normalizeLeaderboardMode(mode);
  const entries = buildLeaderboardEntries(submissions, scoreRecords, normalizedMode);
  const summary = summarizeLeaderboard(entries);

  return {
    mode: normalizedMode,
    generatedAt,
    summary,
    entries,
  };
}

const PUBLIC_DISQUALIFIED_REASON =
  'Karya dinyatakan didiskualifikasi (DIS) oleh panitia dan tidak masuk perhitungan peringkat.';

/**
 * Data leaderboard aman untuk endpoint publik (peserta aktif saja).
 *
 * Mengembalikan skor Sesi 1 (`session1Score`, skala 0–100), skor Sesi 2
 * (`session2Score` / `finalScore`, skala 0–100), dan status tiga kondisi
 * (`'final'` / `'session1'` / `'unscored'`). Tidak pernah mengembalikan
 * catatan juri, catatan kurasi internal Sesi 1, maupun atribut internal admin.
 *
 * Aturan peringkat publik:
 * - Peserta aktif berstatus `final` diurutkan lebih dulu berdasarkan skor Final
 *   Sesi 2 (tie-breaker `liveDemo`, lalu waktu unggah terawal).
 * - Peserta aktif berstatus `session1` diurutkan berdasarkan skor Sesi 1
 *   (tie-breaker `liveDemo`, lalu waktu unggah terawal) dan tetap memperoleh
 *   nomor peringkat berurutan — sehingga saat masih Sesi 1 (belum ada Final),
 *   peringkat tampil `#1`, `#2`, `#3`, dst.
 * - Peserta `unscored` tetap tanpa peringkat (`rank: null`).
 * - Peserta berstatus `DIS` dikecualikan sepenuhnya dari daftar peringkat aktif
 *   (disediakan terpisah melalui `buildPublicDisqualifiedEntries`).
 *
 * @param {{ submissions?: Array<object>, publicScores?: Array<object> }} [options]
 */
export function buildPublicLeaderboard({ submissions = [], publicScores = [] } = {}) {
  const scoreById = new Map();
  for (const record of publicScores ?? []) {
    if (record && typeof record.submissionId === 'string') {
      scoreById.set(record.submissionId, record);
    }
  }

  // Peserta berstatus DIS dikecualikan sepenuhnya dari perhitungan peringkat & Top 5.
  // Catatan Sesi 1 tidak pernah diteruskan ke publik.
  const internal = (Array.isArray(submissions) ? submissions : [])
    .filter((submission) => submission?.isDisqualified !== true && submission?.disqualified !== 1)
    .map((submission) => {
      const record = scoreById.get(submission.id) ?? null;
      const session1 = record?.session1?.scores
        ? {
            scores: record.session1.scores,
            updatedAt: record.session1.updatedAt ?? null,
          }
        : null;
      const session2 = record?.session2?.scores
        ? {
            scores: record.session2.scores,
            updatedAt: record.session2.updatedAt ?? null,
          }
        : record && record.scores !== undefined && record.scores !== null
          ? {
              scores: record.scores,
              updatedAt: record.updatedAt ?? null,
            }
          : null;
      return makeInternalEntry(submission, { session1, session2 });
    });

  let nextRank = 1;
  return rankInternalEntries(internal, 'final').map((entry) => {
    const isScored = entry.status === 'final' || entry.status === 'session1';
    const rank = isScored ? nextRank++ : null;
    return {
      submissionId: entry.submissionId,
      rank,
      members: entry.members,
      leadName: entry.leadName,
      institution: entry.institution,
      status: entry.status,
      session1Score: entry.session1Score,
      session2Score: entry.finalScore,
      finalScore: entry.finalScore,
      createdAt: entry.createdAt,
    };
  });
}

/**
 * Daftar peserta didiskualifikasi (`DIS`) yang ditampilkan di bagian terpisah
 * pada leaderboard publik.
 *
 * Menampilkan alasan asli (`disqualifiedReason`) karya bila tersedia, dan jatuh
 * ke pesan default generik bila alasan kosong. Tidak pernah mengembalikan pelaku
 * (`disqualified_by`) maupun skor penilaian internal.
 *
 * @param {{ submissions?: Array<object> }} [options]
 */
export function buildPublicDisqualifiedEntries({ submissions = [] } = {}) {
  return (Array.isArray(submissions) ? submissions : [])
    .filter((submission) => submission?.isDisqualified === true || submission?.disqualified === 1)
    .map((submission) => {
      const members = Array.isArray(submission?.members) ? submission.members.map(String) : [];
      const reason =
        typeof submission?.disqualifiedReason === 'string' &&
        submission.disqualifiedReason.trim() !== ''
          ? submission.disqualifiedReason
          : PUBLIC_DISQUALIFIED_REASON;
      return {
        submissionId: submission?.id ?? '',
        rank: null,
        members,
        leadName: members[0] ?? '',
        institution: submission?.institution ?? '',
        status: 'disqualified',
        session1Score: null,
        session2Score: null,
        finalScore: null,
        disqualifiedReason: reason,
        createdAt: submission?.createdAt ?? '',
      };
    })
    .sort(compareEarliestSubmit);
}
