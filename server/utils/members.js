/**
 * Parser nama anggota/tim untuk backend — salinan mandiri dari aturan frontend
 * (`src/utils/members.js`) agar folder `server/` tidak bergantung pada `src/`
 * saat dijalankan di container produksi.
 */

/** Batas jumlah nama yang diproses dari satu kiriman (sama dengan APP_CONFIG.maxMembers). */
export const MAX_MEMBER_NAMES = 12;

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
export function parseMemberNames(rawValue, limit = MAX_MEMBER_NAMES) {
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
