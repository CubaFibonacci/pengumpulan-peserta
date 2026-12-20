import { normalizeSearchText } from '../utils/format';

/** Pilihan pengurutan daftar karya. */
export const SORT_OPTIONS = [
  { value: 'newest', label: 'Terbaru' },
  { value: 'oldest', label: 'Terlama' },
  { value: 'name-az', label: 'Nama A–Z' },
  { value: 'name-desc', label: 'Nama Z–A' },
  { value: 'institution-az', label: 'Institusi A–Z' },
];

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
      item.githubUrl ?? '',
      item.deploymentUrl ?? '',
    ].join(' '),
  );
}

/**
 * Memfilter karya berdasarkan kata kunci pencarian.
 *
 * @param {Array<object>} submissions
 * @param {{ query?: string }} [filters]
 * @returns {Array<object>}
 */
export function filterSubmissions(submissions, { query = '' } = {}) {
  const all = Array.isArray(submissions) ? submissions : [];
  const normalizedQuery = normalizeSearchText(query);

  if (!normalizedQuery) return all;

  return all.filter((item) => getSubmissionSearchText(item).includes(normalizedQuery));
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
