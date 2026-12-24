/**
 * Utilitas ekspor CSV sederhana tanpa dependensi.
 * Mendukung escaping nilai (koma, kutip, baris baru) dan BOM UTF-8 agar
 * karakter Indonesia tampil benar saat dibuka di Microsoft Excel.
 */
import { formatDateTimeId } from './format';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Meng-escape satu nilai agar aman sebagai sel CSV (RFC 4180).
 * Nilai yang mengandung koma, kutip ganda, atau baris baru dibungkus kutip ganda.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvValue(value) {
  const text = value === null || value === undefined ? '' : String(value);

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Menyusun teks CSV dari header dan baris data.
 *
 * @param {string[]} headers
 * @param {Array<Array<unknown>>} rows
 * @returns {string}
 */
export function toCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvValue).join(','));
  return lines.join('\r\n');
}

/**
 * Kolom ekspor CSV karya. Urutan kolom konsisten untuk memudahkan pengolahan.
 */
export const SUBMISSION_CSV_HEADERS = [
  'No',
  'ID',
  'Nama Tim / Anggota',
  'Nama Utama',
  'Jumlah Nama',
  'Asal Sekolah / Instansi',
  'ID Video YouTube',
  'Link YouTube',
  'Link Repository GitHub',
  'Link Deployment / Demo Live',
  'Tanggal Unggah (ISO)',
  'Tanggal Unggah (WIB)',
  'Status',
  'Alasan Diskualifikasi',
];

/** Label status peserta untuk rekap/ekspor: `Aktif` atau `DIDISKUALIFIKASI (DIS)`. */
export function getSubmissionStatusLabel(item) {
  return item?.isDisqualified === true ? 'DIDISKUALIFIKASI (DIS)' : 'Aktif';
}

/**
 * Mengubah daftar karya menjadi CSV lengkap dengan BOM UTF-8.
 *
 * @param {Array<object>} submissions
 * @returns {string}
 */
export function submissionsToCsv(submissions) {
  const rows = (submissions ?? []).map((item, index) => [
    index + 1,
    item.id,
    (item.members ?? []).join('; '),
    item.members?.[0] ?? '',
    item.members?.length ?? 0,
    item.institution ?? '',
    item.youtubeId ?? '',
    item.youtubeUrl ?? '',
    item.githubUrl ?? '',
    item.deploymentUrl ?? '',
    item.createdAt ?? '',
    formatDateTimeId(item.createdAt),
    getSubmissionStatusLabel(item),
    item.isDisqualified ? item.disqualifiedReason ?? '' : '',
  ]);

  return `\uFEFF${toCsv(SUBMISSION_CSV_HEADERS, rows)}`;
}

/**
 * Tanggal hari ini di zona WIB dengan format YYYY-MM-DD untuk nama berkas.
 *
 * @param {Date} [now]
 * @returns {string}
 */
export function getWibDateStamp(now = new Date()) {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}
