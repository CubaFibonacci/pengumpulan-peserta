/* eslint-disable no-control-regex -- regex di file ini sengaja mencocokkan karakter kontrol untuk dibuang/ditolak */
/**
 * Utilitas pembersih input (server-side) untuk mencegah XSS dan karakter kontrol.
 * Semua data teks yang masuk ke database dibersihkan di sini terlebih dahulu.
 */

/** Batas mutlak panjang teks setelah pembersihan (sebelum validasi batas field). */
export const ABSOLUTE_TEXT_LIMIT = 5000;

/**
 * Menghapus tag HTML dan kurung sudut secara berulang sampai tidak ada lagi
 * (menangani input bertumpuk seperti `<scr<script>ipt>`).
 *
 * @param {string} text
 * @returns {string}
 */
function stripMarkup(text) {
  let previous;
  let current = text;
  let guard = 0;

  do {
    previous = current;
    current = current.replace(/<[^>]*>/g, ' ');
    guard += 1;
  } while (current !== previous && guard < 10);

  return current.replace(/[<>]/g, '');
}

/**
 * Membersihkan teks bebas menjadi teks polos yang aman ditampilkan:
 * - normalisasi Unicode NFC & baris baru
 * - membuang karakter kontrol / zero-width
 * - membuang tag HTML dan tanda kurung sudut
 * - merapikan spasi berlebih
 *
 * @param {unknown} value
 * @param {{ multiline?: boolean, maxLength?: number }} [options]
 * @returns {string}
 */
export function sanitizePlainText(value, { multiline = false, maxLength = ABSOLUTE_TEXT_LIMIT } = {}) {
  if (typeof value !== 'string') return '';

  let text = value.normalize('NFC');

  if (multiline) {
    text = text.replace(/\r\n?/g, '\n');
    // Buang karakter kontrol kecuali newline (0x0A) dan tab (0x09).
    text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '');
  } else {
    // Buang seluruh karakter kontrol, ganti dengan spasi agar kata tidak menempel.
    text = text.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\u2028\u2029\uFEFF]/g, ' ');
  }

  text = stripMarkup(text);

  if (multiline) {
    text = text
      .replace(/\u00A0/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    text = text.replace(/[\s\u00A0]+/g, ' ').trim();
  }

  return text.slice(0, maxLength).trim();
}

/**
 * Membersihkan identifier login (username/email): hanya membuang spasi tepi dan
 * karakter kontrol. Validasi format dilakukan terpisah oleh `validateLoginPayload`.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeIdentifier(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '')
    .trim();
}
