import { normalizeSearchText } from '../utils/format';

/** Pilihan filter sumber karya di halaman manajemen karya. */
export const SOURCE_TABS = [
  { value: 'all', label: 'Semua Tampil' },
  { value: 'participants', label: 'Karya Peserta' },
  { value: 'demo', label: 'Contoh' },
  { value: 'hidden', label: 'Disembunyikan' },
];

/** Pilihan pengurutan daftar karya. */
export const SORT_OPTIONS = [
  { value: 'newest', label: 'Terbaru' },
  { value: 'oldest', label: 'Terlama' },
  { value: 'name-az', label: 'Nama A–Z' },
  { value: 'name-desc', label: 'Nama Z–A' },
  { value: 'institution-az', label: 'Institusi A–Z' },
];

/**
 * Jumlah karya untuk setiap tab sumber.
 *
 * @param {Array<object>} submissions seluruh karya (termasuk yang tersembunyi)
 * @returns {{ all: number, participants: number, demo: number, hidden: number }}
 */
export function getSourceCounts(submissions) {
  const all = Array.isArray(submissions) ? submissions : [];
  const hidden = all.filter((item) => item.isHidden).length;
  const participants = all.filter((item) => !item.isDemo && !item.isHidden).length;
  const demo = all.filter((item) => item.isDemo && !item.isHidden).length;

  return {
    all: participants + demo,
    participants,
    demo,
    hidden,
  };
}

/**
 * Menggabungkan teks yang bisa dicari dari satu karya.
 * @param {object} item
 * @returns {string}
 */
export function getSubmissionSearchText(item) {
  return normalizeSearchText(
    [
      ...(item.members ?? []),
      item.institution ?? '',
      item.youtubeId ?? '',
      item.youtubeUrl ?? '',
    ].join(' '),
  );
}

/**
 * Memfilter karya berdasarkan tab sumber dan kata kunci pencarian.
 *
 * @param {Array<object>} submissions
 * @param {{ query?: string, source?: 'all' | 'participants' | 'demo' | 'hidden' }} [filters]
 * @returns {Array<object>}
 */
export function filterSubmissions(submissions, { query = '', source = 'all' } = {}) {
  const all = Array.isArray(submissions) ? submissions : [];
  const normalizedQuery = normalizeSearchText(query);

  return all.filter((item) => {
    let matchesSource;

    if (source === 'participants') matchesSource = !item.isDemo && !item.isHidden;
    else if (source === 'demo') matchesSource = item.isDemo && !item.isHidden;
    else if (source === 'hidden') matchesSource = Boolean(item.isHidden);
    else matchesSource = !item.isHidden;

    if (!matchesSource) return false;
    if (!normalizedQuery) return true;

    return getSubmissionSearchText(item).includes(normalizedQuery);
  });
}

/**
 * Mengurutkan karya tanpa mengubah array asli.
 *
 * @param {Array<object>} submissions
 * @param {'newest' | 'oldest' | 'name-az' | 'name-desc' | 'institution-az'} [sortBy]
 * @returns {Array<object>}
 */
export function sortSubmissions(submissions, sortBy = 'newest') {
  const list = [...(submissions ?? [])];
  const time = (item) => {
    const value = new Date(item.createdAt).getTime();
    return Number.isNaN(value) ? 0 : value;
  };
  const leadName = (item) => item.members?.[0] ?? '';
  const compareName = (a, b) =>
    leadName(a).localeCompare(leadName(b), 'id-ID', { sensitivity: 'base' });
  const compareInstitution = (a, b) =>
    String(a.institution ?? '').localeCompare(String(b.institution ?? ''), 'id-ID', {
      sensitivity: 'base',
    });

  if (sortBy === 'oldest') {
    list.sort((a, b) => time(a) - time(b));
  } else if (sortBy === 'name-az') {
    list.sort((a, b) => compareName(a, b) || time(b) - time(a));
  } else if (sortBy === 'name-desc') {
    list.sort((a, b) => compareName(b, a) || time(b) - time(a));
  } else if (sortBy === 'institution-az') {
    list.sort((a, b) => compareInstitution(a, b) || time(b) - time(a));
  } else {
    list.sort((a, b) => time(b) - time(a));
  }

  return list;
}
