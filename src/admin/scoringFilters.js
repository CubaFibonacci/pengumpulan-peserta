import { normalizeSearchText } from '../utils/format';
import { calculateScoreSummary } from '../utils/scoring';

/** Pilihan filter status penilaian di halaman Penilaian. */
export const SCORING_STATUS_TABS = [
  { value: 'all', label: 'Semua' },
  { value: 'unscored', label: 'Belum Dinilai' },
  { value: 'scored', label: 'Sudah Dinilai' },
];

/** Pilihan pengurutan daftar penilaian (bawaan: papan peringkat skor tertinggi). */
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
 * Menggabungkan karya yang tampil dengan penilaiannya, lengkap dengan ringkasan
 * total/rata-rata dan peringkat papan skor (hanya untuk karya yang sudah dinilai).
 * Karya yang disembunyikan tidak diikutkan.
 *
 * @param {Array<object>} submissions seluruh karya (termasuk yang tersembunyi)
 * @param {Array<object> | Record<string, object> | null} scoresById
 * @returns {Array<object>}
 */
export function buildScoringRows(submissions, scoresById) {
  const visible = (Array.isArray(submissions) ? submissions : []).filter((item) => !item.isHidden);

  const rows = visible.map((item) => {
    const record = lookupScore(scoresById, item.id);
    const summary = record ? calculateScoreSummary(record.scores) : null;
    return {
      ...item,
      score: summary ? record : null,
      summary,
      status: summary ? 'scored' : 'unscored',
      rank: null,
    };
  });

  const ranked = rows
    .filter((row) => row.summary)
    .sort(
      (a, b) =>
        b.summary.average - a.summary.average ||
        b.summary.total - a.summary.total ||
        compareNames(a, b),
    );

  const rankById = new Map(ranked.map((row, index) => [row.id, index + 1]));
  return rows.map((row) => ({ ...row, rank: rankById.get(row.id) ?? null }));
}

/**
 * Menyaring baris penilaian berdasarkan kata kunci dan status penilaian.
 *
 * @param {Array<object>} rows hasil `buildScoringRows`
 * @param {{ query?: string, status?: 'all' | 'scored' | 'unscored' }} [filters]
 * @returns {Array<object>}
 */
export function filterScoringRows(rows, filters = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const { query = '', status = 'all' } = filters ?? {};
  const normalizedQuery = normalizeSearchText(query);

  return list.filter((row) => {
    if (status === 'scored' && row.status !== 'scored') return false;
    if (status === 'unscored' && row.status !== 'unscored') return false;

    if (!normalizedQuery) return true;

    const haystack = [
      ...(row.members ?? []),
      row.institution ?? '',
      row.score?.note ?? '',
      row.youtubeId ?? '',
    ].join(' ');

    return normalizeSearchText(haystack).includes(normalizedQuery);
  });
}

/**
 * Mengurutkan baris penilaian. Mode `highest` adalah papan peringkat: karya yang
 * sudah dinilai tampil lebih dulu (rata-rata tertinggi), disusul yang belum dinilai.
 *
 * @param {Array<object>} rows
 * @param {'highest' | 'lowest' | 'newest' | 'name-az'} [sortBy]
 * @returns {Array<object>}
 */
export function sortScoringRows(rows, sortBy = 'highest') {
  const list = [...(Array.isArray(rows) ? rows : [])];

  const scoredFirst = (a, b) => Number(!a.summary) - Number(!b.summary);

  if (sortBy === 'lowest') {
    return list.sort(
      (a, b) =>
        scoredFirst(a, b) ||
        (a.summary && b.summary
          ? a.summary.average - b.summary.average || a.summary.total - b.summary.total
          : 0) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        compareNames(a, b),
    );
  }

  if (sortBy === 'newest') {
    return list.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || compareNames(a, b),
    );
  }

  if (sortBy === 'name-az') {
    return list.sort(compareNames);
  }

  // 'highest' (bawaan): papan peringkat skor tertinggi, yang belum dinilai di bawah.
  return list.sort(
    (a, b) =>
      scoredFirst(a, b) ||
      (a.summary && b.summary
        ? b.summary.average - a.summary.average || b.summary.total - a.summary.total
        : 0) ||
      (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
      compareNames(a, b),
  );
}

/**
 * Jumlah karya per status penilaian untuk tab filter.
 *
 * @param {Array<object>} rows
 * @returns {{ all: number, scored: number, unscored: number }}
 */
export function getScoringStatusCounts(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const scored = list.filter((row) => row.summary).length;
  return { all: list.length, scored, unscored: list.length - scored };
}

/**
 * Statistik penilaian untuk dashboard: total karya tampil, jumlah sudah/belum
 * dinilai, dan rata-rata skor keseluruhan (skala 0–100) dari karya yang dinilai.
 * Karya yang disembunyikan tidak dihitung.
 *
 * @param {Array<object>} submissions seluruh karya (termasuk yang tersembunyi)
 * @param {Array<object> | Record<string, object> | null} scoresById
 * @returns {{ totalWorks: number, scoredCount: number, unscoredCount: number, overallAverage: number | null, completionRate: number }}
 */
export function computeScoringStats(submissions, scoresById) {
  const visible = (Array.isArray(submissions) ? submissions : []).filter((item) => !item.isHidden);
  let scoredCount = 0;
  let sumAverage = 0;

  for (const item of visible) {
    const record = lookupScore(scoresById, item.id);
    const summary = record ? calculateScoreSummary(record.scores) : null;
    if (summary) {
      scoredCount += 1;
      sumAverage += summary.average;
    }
  }

  const totalWorks = visible.length;
  return {
    totalWorks,
    scoredCount,
    unscoredCount: totalWorks - scoredCount,
    overallAverage: scoredCount > 0 ? sumAverage / scoredCount : null,
    completionRate: totalWorks > 0 ? Math.round((scoredCount / totalWorks) * 100) : 0,
  };
}
