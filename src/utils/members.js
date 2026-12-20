import { APP_CONFIG } from '../config/app.js';

/** Prefix penomoran/bullet yang sering ikut ter-paste, mis. "1.", "-", "•", "(2)". */
const LIST_PREFIX_PATTERN = /^(?:[-–—•*]+|\(?\d+[.)]?\)?)\s*/;

/**
 * Memecah input "Nama Anggota / Tim" menjadi daftar nama yang bersih.
 * Pemisah yang dikenali: baris baru, koma, dan titik koma.
 * Nama yang sama (tanpa membedakan huruf besar/kecil) hanya dihitung sekali.
 *
 * @param {string} rawValue
 * @param {number} [limit]
 * @returns {string[]}
 */
export function parseMemberNames(rawValue, limit = APP_CONFIG.maxMembers) {
  if (typeof rawValue !== 'string') return [];

  const names = [];
  const seen = new Set();

  for (const part of rawValue.split(/[\n,;]+/)) {
    const cleaned = part
      .replace(LIST_PREFIX_PATTERN, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) continue;

    const key = cleaned.toLocaleLowerCase('id-ID');
    if (seen.has(key)) continue;

    seen.add(key);
    names.push(cleaned);

    if (names.length >= limit) break;
  }

  return names;
}

/**
 * Inisial maksimal dua huruf untuk avatar, mis. "Tim Nusantara Creative" -> "NC".
 *
 * @param {string} name
 * @returns {string}
 */
export function getInitials(name) {
  if (typeof name !== 'string') return '?';

  const withoutPrefix = name.replace(/^(tim|team|grup|kelompok)\s+/i, '').trim();
  const words = withoutPrefix
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((word) => word && /\p{L}/u.test(word));

  if (words.length === 0) {
    return name.trim().charAt(0).toUpperCase() || '?';
  }

  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}
