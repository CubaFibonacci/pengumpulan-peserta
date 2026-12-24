import { normalizeSearchText } from '../utils/format';

/** Pilihan pengurutan daftar karya. */
export const SORT_OPTIONS = [
  { value: 'newest', label: 'Terbaru' },
  { value: 'oldest', label: 'Terlama' },
  { value: 'name-az', label: 'Nama A–Z' },
  { value: 'name-desc', label: 'Nama Z–A' },
  { value: 'institution-az', label: 'Institusi A–Z' },
];

/** Filter status peserta pada Manajemen Karya (`Semua`, `Aktif`, `Didiskualifikasi`). */
export const SUBMISSION_STATUS_TABS = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Aktif' },
  { value: 'disqualified', label: 'Didiskualifikasi' },
];

/** True bila karya berstatus didiskualifikasi (DIS). */
export function isDisqualifiedSubmission(item) {
  return item?.isDisqualified === true;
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
      item.githubUrl ?? '',
      item.deploymentUrl ?? '',
      item.disqualifiedReason ?? '',
    ].join(' '),
  );
}

/**
 * Jumlah karya per status peserta untuk tab filter: `{ all, active, disqualified }`.
 *
 * @param {Array<object>} submissions
 * @returns {{ all: number, active: number, disqualified: number }}
 */
export function getSubmissionStatusCounts(submissions) {
  const list = Array.isArray(submissions) ? submissions : [];
  let disqualified = 0;
  for (const item of list) if (isDisqualifiedSubmission(item)) disqualified += 1;
  return { all: list.length, active: list.length - disqualified, disqualified };
}

/**
 * Memfilter karya berdasarkan kata kunci pencarian dan status peserta
 * (`all` | `active` | `disqualified`). Alasan diskualifikasi ikut dapat dicari.
 *
 * @param {Array<object>} submissions
 * @param {{ query?: string, status?: 'all' | 'active' | 'disqualified' }} [filters]
 * @returns {Array<object>}
 */
export function filterSubmissions(submissions, { query = '', status = 'all' } = {}) {
  const all = Array.isArray(submissions) ? submissions : [];
  const normalizedQuery = normalizeSearchText(query);

  return all.filter((item) => {
    if (status === 'disqualified' && !isDisqualifiedSubmission(item)) return false;
    if (status === 'active' && isDisqualifiedSubmission(item)) return false;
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
