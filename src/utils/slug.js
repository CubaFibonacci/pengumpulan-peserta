/**
 * Utilitas tautan langsung (deep link) peserta lewat hash URL, mis. `#peserta-tim-nusantara`.
 * Membuat slug dari nama utama karya dan mencocokkannya kembali ke daftar karya.
 */

export const PARTICIPANT_HASH_PREFIX = '#peserta-';
const MAX_SLUG_LENGTH = 60;

/**
 * Mengubah nama menjadi slug URL huruf kecil (huruf non-ASCII dinormalisasi).
 *
 * @param {string} name
 * @returns {string}
 */
export function slugifyParticipantName(name) {
  const slug = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, '');

  return slug || 'peserta';
}

/**
 * Peta `id -> slug` untuk seluruh karya. Nama utama yang sama mendapat akhiran
 * `-2`, `-3`, ... agar setiap karya tetap punya tautan unik.
 *
 * @param {Array<object>} submissions
 * @returns {Map<string, string>}
 */
export function buildParticipantSlugMap(submissions) {
  const list = Array.isArray(submissions) ? submissions : [];
  const used = new Set();
  const map = new Map();

  for (const item of list) {
    if (!item || item.id === undefined || item.id === null) continue;

    const base = slugifyParticipantName(item.members?.[0] ?? '');
    let slug = base;
    let suffix = 2;
    while (used.has(slug)) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    used.add(slug);
    map.set(String(item.id), slug);
  }

  return map;
}

/**
 * Hash deep link untuk satu karya, mis. `#peserta-tim-nusantara-creative`.
 *
 * @param {object} submission
 * @param {Array<object>} [submissions] daftar lengkap untuk menjamin slug unik
 * @returns {string}
 */
export function buildParticipantHash(submission, submissions = [submission]) {
  if (!submission) return '';
  const map = buildParticipantSlugMap(submissions);
  const slug =
    map.get(String(submission.id)) ?? slugifyParticipantName(submission.members?.[0] ?? '');
  return `${PARTICIPANT_HASH_PREFIX}${slug}`;
}

/**
 * Mengambil bagian slug dari hash `#peserta-...`. Mengembalikan string kosong
 * bila hash bukan hash peserta.
 *
 * @param {string} hash
 * @returns {string}
 */
export function parseParticipantHash(hash) {
  const raw = String(hash ?? '').trim();
  const match = /^#peserta-(.+)$/i.exec(raw);
  if (!match) return '';

  let slug = match[1];
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // Biarkan slug apa adanya bila mengandung karakter percent yang tidak valid.
  }

  return slug.trim().toLowerCase().replace(/\/+$/, '');
}

/**
 * @param {string} hash
 * @returns {boolean}
 */
export function isParticipantHash(hash) {
  return parseParticipantHash(hash) !== '';
}

/**
 * Mencari karya yang cocok dengan hash peserta. Mencocokkan slug nama utama
 * lebih dulu, lalu ID karya sebagai cadangan (`#peserta-demo-1`).
 *
 * @param {Array<object>} submissions
 * @param {string} hash
 * @returns {object | null}
 */
export function findSubmissionByParticipantHash(submissions, hash) {
  const slug = parseParticipantHash(hash);
  if (!slug) return null;

  const list = Array.isArray(submissions) ? submissions : [];
  const map = buildParticipantSlugMap(list);

  for (const item of list) {
    if (map.get(String(item.id)) === slug) return item;
  }

  return list.find((item) => String(item.id).toLowerCase() === slug) ?? null;
}
