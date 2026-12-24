import { normalizeSearchText } from '../utils/format';
import {
  calculateFinalScore,
  calculateSession1Score,
  calculateWeightedScore,
  getScoreStatus,
  normalizeScoreRecord,
  SESSION1_CRITERIA,
  SESSION2_CRITERIA,
} from '../utils/scoring';

/** Pilihan filter status penilaian di halaman Penilaian. */
export const SCORING_STATUS_TABS = [
  { value: 'all', label: 'Semua' },
  { value: 'unscored', label: 'Belum Dinilai' },
  { value: 'session1', label: 'Sesi 1 Selesai' },
  { value: 'final', label: 'Final Selesai' },
  { value: 'disqualified', label: 'Didiskualifikasi' },
];

/** Pilihan pengurutan daftar penilaian (bawaan: papan peringkat skor final tertinggi). */
export const SCORING_SORT_OPTIONS = [
  { value: 'highest', label: 'Skor Tertinggi' },
  { value: 'lowest', label: 'Skor Terendah' },
  { value: 'newest', label: 'Terbaru' },
  { value: 'name-az', label: 'Nama A–Z' },
];

/**
 * @param {Array<object> | Record<string, object> | null | undefined} scoresById
 * @param {string} id
 * @returns {object | null}
 */
function lookupScore(scoresById, id) {
  if (!scoresById) return null;
  if (typeof scoresById.get === 'function') return scoresById.get(id) ?? null;
  return scoresById[id] ?? null;
}

function compareNames(a, b) {
  return a.members
    .join(' ')
    .localeCompare(b.members.join(' '), 'id-ID', { sensitivity: 'base' });
}

/**
 * Menggabungkan karya dengan penilaiannya (2 sesi) lengkap dengan skor
 * Sesi 1, skor final Sesi 2, ringkasan berbobot, status, dan peringkat
 * papan skor final.
 *
 * @param {Array<object>} submissions seluruh karya
 * @param {Array<object> | Record<string, object> | null} scoresById
 * @returns {Array<object>}
 */
export function buildScoringRows(submissions, scoresById) {
  const list = Array.isArray(submissions) ? submissions : [];

  const rows = list.map((item) => {
    const rawRecord = lookupScore(scoresById, item.id);
    const record = rawRecord ? normalizeScoreRecord(rawRecord) : null;
    const session1 = record?.session1 ?? null;
    const session2 = record?.session2 ?? null;

    const session1Summary = session1
      ? calculateWeightedScore(session1.scores, SESSION1_CRITERIA)
      : null;
    const finalSummary = session2
      ? calculateWeightedScore(session2.scores, SESSION2_CRITERIA)
      : null;
    const session1Score = session1 ? calculateSession1Score(session1.scores) : null;
    const finalScore = session2 ? calculateFinalScore(session2.scores) : null;
    const status = getScoreStatus(record);

    return {
      ...item,
      score: record,
      summary: finalSummary,
      session1,
      session2,
      session1Summary,
      finalSummary,
      session1Score,
      finalScore,
      status,
      isDisqualified: item.isDisqualified === true,
      disqualifiedReason: item.disqualifiedReason ?? null,
      rank: null,
    };
  });

  // Peserta DIS dikecualikan dari papan peringkat sementara (kandidat juara).
  const ranked = rows
    .filter((row) => row.finalSummary && !row.isDisqualified)
    .sort(
      (a, b) =>
        (b.finalScore ?? 0) - (a.finalScore ?? 0) ||
        (b.session1Score ?? 0) - (a.session1Score ?? 0) ||
        compareNames(a, b),
    );

  const rankById = new Map(ranked.map((row, index) => [row.id, index + 1]));
  return rows.map((row) => ({ ...row, rank: rankById.get(row.id) ?? null }));
}

/**
 * Menyaring baris penilaian berdasarkan kata kunci (termasuk catatan kedua sesi)
 * dan status penilaian (`all` | `unscored` | `session1` | `final`).
 *
 * @param {Array<object>} rows hasil `buildScoringRows`
 * @param {{ query?: string, status?: 'all' | 'unscored' | 'session1' | 'final' }} [filters]
 * @returns {Array<object>}
 */
export function filterScoringRows(rows, filters = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const { query = '', status = 'all' } = filters ?? {};
  const normalizedQuery = normalizeSearchText(query);
  const effectiveStatus = status === 'scored' ? 'final' : status;

  return list.filter((row) => {
    if (effectiveStatus === 'disqualified') {
      if (!row.isDisqualified) return false;
    } else if (effectiveStatus !== 'all' && row.isDisqualified) {
      // Peserta DIS hanya tampil di tab "Semua" & "Didiskualifikasi".
      return false;
    }

    if (effectiveStatus === 'unscored' && row.status !== 'unscored') return false;
    if (effectiveStatus === 'session1' && row.status !== 'session1') return false;
    if (effectiveStatus === 'final' && row.status !== 'final') return false;

    if (!normalizedQuery) return true;

    const haystack = [
      ...(row.members ?? []),
      row.institution ?? '',
      row.session1?.note ?? '',
      row.session2?.note ?? '',
      row.score?.session1?.note ?? '',
      row.score?.session2?.note ?? '',
      row.youtubeId ?? '',
      row.youtubeUrl ?? '',
      row.githubUrl ?? '',
      row.deploymentUrl ?? '',
    ].join(' ');

    return normalizeSearchText(haystack).includes(normalizedQuery);
  });
}

function scoreCategory(row) {
  if (row.status === 'final' || row.finalSummary) return 0;
  if (row.status === 'session1' || row.session1Summary) return 1;
  return 2;
}

/**
 * Mengurutkan baris penilaian. Mode `highest`/`lowest`: karya final lebih dulu
 * (berdasarkan skor final), disusul karya yang baru dinilai Sesi 1, lalu yang
 * belum dinilai.
 *
 * @param {Array<object>} rows
 * @param {'highest' | 'lowest' | 'newest' | 'name-az'} [sortBy]
 * @returns {Array<object>}
 */
export function sortScoringRows(rows, sortBy = 'highest') {
  const list = [...(Array.isArray(rows) ? rows : [])];

  if (sortBy === 'newest') {
    return list.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || compareNames(a, b),
    );
  }

  if (sortBy === 'name-az') {
    return list.sort(compareNames);
  }

  const direction = sortBy === 'lowest' ? 1 : -1;

  return list.sort((a, b) => {
    const categoryDiff = scoreCategory(a) - scoreCategory(b);
    if (categoryDiff !== 0) return categoryDiff;

    const category = scoreCategory(a);
    if (category === 0) {
      const diff = ((a.finalScore ?? 0) - (b.finalScore ?? 0)) * direction;
      if (diff !== 0) return diff;
      const sessionDiff = ((a.session1Score ?? 0) - (b.session1Score ?? 0)) * direction;
      if (sessionDiff !== 0) return sessionDiff;
    } else if (category === 1) {
      const diff = ((a.session1Score ?? 0) - (b.session1Score ?? 0)) * direction;
      if (diff !== 0) return diff;
    }

    const rankDiff =
      (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER);
    if (rankDiff !== 0) return rankDiff;
    return (
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
      compareNames(a, b)
    );
  });
}

/**
 * Jumlah karya per status penilaian untuk tab filter.
 *
 * @param {Array<object>} rows
 * @returns {{ all: number, unscored: number, session1: number, final: number, disqualified: number }}
 */
export function getScoringStatusCounts(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let unscored = 0;
  let session1 = 0;
  let final = 0;
  let disqualified = 0;
  for (const row of list) {
    if (row.isDisqualified) {
      disqualified += 1;
      continue;
    }
    if (row.status === 'final') final += 1;
    else if (row.status === 'session1') session1 += 1;
    else unscored += 1;
  }
  return { all: list.length, unscored, session1, final, disqualified };
}

/**
 * Statistik penilaian untuk dashboard:
 * - `finalCount` (alias `scoredCount`): karya dengan skor Final Sesi 2.
 * - `session1DoneCount`: karya yang sudah punya entri Sesi 1 (termasuk final).
 * - `session1OnlyCount` (alias `session1Count`): karya yang baru dinilai Sesi 1.
 * - `session1Average`: rata-rata skor Sesi 1 dari karya ber-Sesi 1.
 * - `overallAverage`: rata-rata skor Final dari karya final.
 *
 * @param {Array<object>} submissions seluruh karya
 * @param {Array<object> | Record<string, object> | null} scoresById
 * @returns {{
 *   totalWorks: number,
 *   unscoredCount: number,
 *   session1Count: number,
 *   session1OnlyCount: number,
 *   finalCount: number,
 *   scoredCount: number,
 *   session1DoneCount: number,
 *   session1Average: number | null,
 *   overallAverage: number | null,
 *   completionRate: number
 * }}
 */
export function computeScoringStats(submissions, scoresById) {
  const list = Array.isArray(submissions) ? submissions : [];
  let unscoredCount = 0;
  let session1DoneCount = 0;
  let session1OnlyCount = 0;
  let finalCount = 0;
  let session1Sum = 0;
  let finalSum = 0;

  for (const item of list) {
    const rawRecord = lookupScore(scoresById, item.id);
    const record = rawRecord ? normalizeScoreRecord(rawRecord) : null;
    const hasSession1 = Boolean(record?.session1);
    const hasSession2 = Boolean(record?.session2);

    if (hasSession1) {
      session1DoneCount += 1;
      const score = calculateSession1Score(record.session1.scores);
      if (score !== null) session1Sum += score;
    }
    if (hasSession2) {
      finalCount += 1;
      const score = calculateFinalScore(record.session2.scores);
      if (score !== null) finalSum += score;
    }
    if (hasSession1 && !hasSession2) session1OnlyCount += 1;
    if (!hasSession1 && !hasSession2) unscoredCount += 1;
  }

  const totalWorks = list.length;
  return {
    totalWorks,
    unscoredCount,
    session1Count: session1OnlyCount,
    session1OnlyCount,
    finalCount,
    scoredCount: finalCount,
    session1DoneCount,
    session1Average: session1DoneCount > 0 ? session1Sum / session1DoneCount : null,
    overallAverage: finalCount > 0 ? finalSum / finalCount : null,
    completionRate: totalWorks > 0 ? Math.round((finalCount / totalWorks) * 100) : 0,
  };
}
