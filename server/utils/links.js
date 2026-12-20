/**
 * Validasi & normalisasi tautan karya (Repository GitHub + Deployment / Demo Live).
 *
 * Modul ini adalah salinan mandiri dari aturan frontend (`src/utils/links.js`)
 * agar folder `server/` tidak bergantung pada `src/` saat dijalankan di produksi.
 */

export const LINK_MAX_LENGTH = 500;

const ERROR_GITHUB_EMPTY = 'Link Repository GitHub wajib diisi.';
const ERROR_GITHUB_SPACE = 'Link Repository GitHub tidak boleh mengandung spasi.';
const ERROR_GITHUB_PROTOCOL = 'Link Repository GitHub harus diawali http:// atau https://.';
const ERROR_GITHUB_MAX = `Link Repository GitHub maksimal ${LINK_MAX_LENGTH} karakter.`;
const ERROR_GITHUB_FORMAT =
  'Format link Repository GitHub tidak valid. Contoh: https://github.com/username/repo';
const ERROR_GITHUB_HOST = 'Link Repository GitHub harus menggunakan domain github.com.';
const ERROR_GITHUB_INCOMPLETE =
  'Link Repository GitHub harus mengarah ke halaman repositori (owner/repo). Contoh: https://github.com/username/repo';
const ERROR_GITHUB_NAME = 'Nama pemilik atau repositori GitHub tidak valid. Periksa kembali link karyamu.';

const ERROR_DEPLOYMENT_EMPTY = 'Link Deployment / Demo Live wajib diisi.';
const ERROR_DEPLOYMENT_SPACE = 'Link Deployment tidak boleh mengandung spasi.';
const ERROR_DEPLOYMENT_PROTOCOL = 'Link Deployment harus diawali http:// atau https://.';
const ERROR_DEPLOYMENT_MAX = `Link Deployment maksimal ${LINK_MAX_LENGTH} karakter.`;
const ERROR_DEPLOYMENT_FORMAT =
  'Format link Deployment tidak valid. Contoh: https://nama-aplikasi.vercel.app';
const ERROR_DEPLOYMENT_CREDENTIALS = 'Link Deployment tidak boleh memuat username atau password.';
const ERROR_DEPLOYMENT_LOCALHOST = 'Link Deployment harus berupa alamat publik (bukan localhost).';
const ERROR_DEPLOYMENT_HOST =
  'Link Deployment harus menggunakan alamat domain yang valid. Contoh: https://nama-aplikasi.vercel.app';

/** Pola username GitHub: 1–39 karakter alfanumerik/tanda hubung, tidak diawali/diakhiri tanda hubung. */
const GITHUB_OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
/** Pola nama repositori GitHub: huruf, angka, titik, garis bawah, tanda hubung (maks. 100). */
const GITHUB_REPO_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;
const HTTP_PREFIX_PATTERN = /^https?:\/\//i;
const WHITESPACE_PATTERN = /\s/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

function invalid(error) {
  return { valid: false, url: null, error };
}

function valid(url) {
  return { valid: true, url, error: '' };
}

function normalizeRaw(rawValue) {
  return typeof rawValue === 'string' ? rawValue.trim() : '';
}

/**
 * Validasi awal yang sama untuk kedua jenis tautan:
 * wajib diisi, tanpa spasi/karakter kontrol, wajib diawali http:// atau https://.
 *
 * @param {string} raw
 * @returns {{ url?: URL, error?: 'EMPTY' | 'SPACE' | 'MAX' | 'PROTOCOL' | 'FORMAT' }}
 */
function parseHttpUrl(raw) {
  if (!raw) return { error: 'EMPTY' };
  if (WHITESPACE_PATTERN.test(raw) || CONTROL_CHAR_PATTERN.test(raw)) return { error: 'SPACE' };
  if (raw.length > LINK_MAX_LENGTH) return { error: 'MAX' };
  // Tanpa auto-prefix: "github.com/owner/repo" atau "javascript:..." langsung ditolak.
  if (!HTTP_PREFIX_PATTERN.test(raw)) return { error: 'PROTOCOL' };

  let url;
  try {
    url = new URL(raw);
  } catch {
    return { error: 'FORMAT' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { error: 'PROTOCOL' };
  return { url };
}

/**
 * Memvalidasi & menormalkan link Repository GitHub.
 *
 * Aturan:
 * - wajib diisi, tanpa spasi, harus diawali `http://` atau `https://`
 * - host hanya `github.com` (atau `www.github.com`)
 * - path minimal `/owner/repo`; segmen lebih dalam, query, hash, dan akhiran `.git` dibuang
 * - hasil kanonik: `https://github.com/owner/repo`
 *
 * @param {unknown} rawValue
 * @returns {{ valid: boolean, url: string | null, error: string }}
 */
export function parseGithubUrl(rawValue) {
  const raw = normalizeRaw(rawValue);
  const parsed = parseHttpUrl(raw);

  if (parsed.error) {
    switch (parsed.error) {
      case 'EMPTY':
        return invalid(ERROR_GITHUB_EMPTY);
      case 'SPACE':
        return invalid(ERROR_GITHUB_SPACE);
      case 'MAX':
        return invalid(ERROR_GITHUB_MAX);
      case 'PROTOCOL':
        return invalid(ERROR_GITHUB_PROTOCOL);
      default:
        return invalid(ERROR_GITHUB_FORMAT);
    }
  }

  const url = parsed.url;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');

  if (host !== 'github.com' && host !== 'www.github.com') {
    return invalid(ERROR_GITHUB_HOST);
  }
  if (url.port) return invalid(ERROR_GITHUB_HOST);
  if (url.username || url.password) return invalid(ERROR_GITHUB_FORMAT);

  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length < 2) return invalid(ERROR_GITHUB_INCOMPLETE);

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');
  if (!repo) return invalid(ERROR_GITHUB_INCOMPLETE);
  if (
    !GITHUB_OWNER_PATTERN.test(owner) ||
    !GITHUB_REPO_PATTERN.test(repo) ||
    repo === '.' ||
    repo === '..'
  ) {
    return invalid(ERROR_GITHUB_NAME);
  }

  return valid(`https://github.com/${owner}/${repo}`);
}

/**
 * Memvalidasi & menormalkan link Deployment / Demo Live.
 *
 * Aturan:
 * - wajib diisi, tanpa spasi, harus diawali `http://` atau `https://`
 * - hostname harus berupa domain publik (mengandung titik, bukan localhost)
 * - path `/` kosong dirapikan; query & hash dipertahankan
 * - maksimal 500 karakter
 *
 * @param {unknown} rawValue
 * @returns {{ valid: boolean, url: string | null, error: string }}
 */
export function parseDeploymentUrl(rawValue) {
  const raw = normalizeRaw(rawValue);
  const parsed = parseHttpUrl(raw);

  if (parsed.error) {
    switch (parsed.error) {
      case 'EMPTY':
        return invalid(ERROR_DEPLOYMENT_EMPTY);
      case 'SPACE':
        return invalid(ERROR_DEPLOYMENT_SPACE);
      case 'MAX':
        return invalid(ERROR_DEPLOYMENT_MAX);
      case 'PROTOCOL':
        return invalid(ERROR_DEPLOYMENT_PROTOCOL);
      default:
        return invalid(ERROR_DEPLOYMENT_FORMAT);
    }
  }

  const url = parsed.url;
  if (url.username || url.password) return invalid(ERROR_DEPLOYMENT_CREDENTIALS);

  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) {
    return invalid(ERROR_DEPLOYMENT_LOCALHOST);
  }
  if (!host.includes('.')) return invalid(ERROR_DEPLOYMENT_HOST);

  const pathname = url.pathname === '/' ? '' : url.pathname;
  const canonical = `${url.origin}${pathname}${url.search}${url.hash}`;
  if (canonical.length > LINK_MAX_LENGTH) return invalid(ERROR_DEPLOYMENT_MAX);

  // Pastikan host pada URL kanonik juga sudah lowercase & tanpa garis miring trailing.
  return valid(canonical);
}
