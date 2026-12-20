/**
 * Format tanggal ke bahasa Indonesia, mis. "20 Des 2026" (zona WIB).
 *
 * @param {string} isoString
 * @returns {string}
 */
export function formatDateId(isoString) {
  if (isoString === null || isoString === undefined || isoString === '') return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

/**
 * Format jam ke zona WIB, mis. "19.42 WIB".
 *
 * @param {string | number | Date} value
 * @returns {string}
 */
export function formatTimeId(value) {
  if (value === null || value === undefined || value === '') return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(date);

  const hour = (parts.find((part) => part.type === 'hour')?.value ?? '00').padStart(2, '0');
  const minute = (parts.find((part) => part.type === 'minute')?.value ?? '00').padStart(2, '0');

  return `${hour}.${minute} WIB`;
}

/**
 * Format tanggal dan jam lengkap, mis. "20 Des 2026, 14.05 WIB".
 *
 * @param {string | number | Date} value
 * @returns {string}
 */
export function formatDateTimeId(value) {
  if (value === null || value === undefined || value === '') return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${formatDateId(date.toISOString())}, ${formatTimeId(date)}`;
}

/**
 * Normalisasi teks untuk pencarian: huruf kecil, tanpa diakritik.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * True bila karya dikirim dalam 24 jam terakhir (dipakai untuk badge "Baru").
 *
 * @param {string} isoString
 * @param {number} [now]
 * @returns {boolean}
 */
export function isWithinLastDay(isoString, now = Date.now()) {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return false;
  const diff = now - timestamp;
  return diff >= 0 && diff < 24 * 60 * 60 * 1000;
}

/**
 * Nomor urut tampilan dengan padding dua digit, mis. 3 -> "03".
 *
 * @param {number} value
 * @returns {string}
 */
export function padTwo(value) {
  return String(Math.max(0, value)).padStart(2, '0');
}
