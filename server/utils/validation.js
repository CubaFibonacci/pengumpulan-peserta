import { parseMemberNames } from './members.js';
import { parseYouTubeUrl } from './youtube.js';
import { parseDeploymentUrl, parseGithubUrl } from './links.js';
import { sanitizeIdentifier, sanitizePlainText } from './sanitize.js';

/** Aturan penilaian (disamakan dengan `src/utils/scoring.js`, tidak diimpor dari `src/`). */
export const SCORE_MIN = 0;
export const SCORE_MAX = 100;
export const SCORE_NOTE_MAX_LENGTH = 500;
export const SCORE_CRITERIA_KEYS = ['liveDemo', 'technical', 'functionality', 'presentation', 'uiux'];

/** Pola identifier login: username atau email yang wajar, tanpa spasi/kutip/tanda berbahaya. */
export const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._@+-]{2,253}$/;
export const SUBMISSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const PASSWORD_MAX_LENGTH = 200;

function asPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

/**
 * Validasi ID karya dari parameter URL.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isValidSubmissionId(raw) {
  return typeof raw === 'string' && SUBMISSION_ID_PATTERN.test(raw);
}

/**
 * Validasi payload login. Password TIDAK di-trim/diubah agar sama persis dengan
 * yang di-hash; hanya tipe & panjangnya yang diperiksa.
 *
 * @param {unknown} body
 * @returns {{ valid: boolean, errors: Record<string, string>, values: { username: string, password: string } }}
 */
export function validateLoginPayload(body) {
  const data = asPlainObject(body);
  const errors = {};

  const rawUsername = typeof data.username === 'string' ? data.username.trim() : '';
  const username = sanitizeIdentifier(data.username);
  // Karakter kontrol / zero-width tidak boleh "dibuang diam-diam" lalu lolos sebagai username lain.
  // eslint-disable-next-line no-control-regex
  const hasForbiddenChars = /[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/.test(rawUsername);
  if (!username) {
    errors.username = 'Username atau email wajib diisi.';
  } else if (hasForbiddenChars || !IDENTIFIER_PATTERN.test(username)) {
    errors.username = 'Format username atau email tidak valid.';
  }

  const password = typeof data.password === 'string' ? data.password : '';
  if (typeof data.password !== 'string' || password.length === 0) {
    errors.password = 'Password wajib diisi.';
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Password maksimal ${PASSWORD_MAX_LENGTH} karakter.`;
  } else if (password.includes('\u0000')) {
    errors.password = 'Password mengandung karakter yang tidak valid.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: { username, password },
  };
}

/**
 * Mengambil nilai tautan dari payload: camelCase diprioritaskan, snake_case diterima sebagai alias.
 * @param {Record<string, unknown>} data
 * @param {string} camelKey
 * @param {string} snakeKey
 */
function readLinkField(data, camelKey, snakeKey) {
  return data[camelKey] !== undefined ? data[camelKey] : data[snakeKey];
}

/**
 * Memvalidasi satu kolom tautan; tipe selain string dianggap format tidak valid.
 * @param {unknown} value
 * @param {(raw: unknown) => { valid: boolean, url: string | null, error: string }} parser
 * @param {string} typeError
 */
function validateLinkField(value, parser, typeError) {
  if (value === undefined || value === null) return parser('');
  if (typeof value !== 'string') return { valid: false, url: null, error: typeError };
  return parser(value);
}

const GITHUB_FORMAT_ERROR =
  'Format link Repository GitHub tidak valid. Contoh: https://github.com/username/repo';
const DEPLOYMENT_FORMAT_ERROR =
  'Format link Deployment tidak valid. Contoh: https://nama-aplikasi.vercel.app';

/**
 * Validasi & sanitasi payload karya (dipakai endpoint publik dan admin).
 *
 * Field tautan menerima `githubUrl`/`deploymentUrl` (camelCase, prioritas) atau
 * `github_url`/`deployment_url` (snake_case). Keduanya wajib diisi untuk kiriman baru/edit.
 *
 * @param {unknown} body
 * @returns {{ valid: boolean, errors: Record<string, string>, record: { members: string[], institution: string, youtubeId: string, youtubeUrl: string, githubUrl: string, deploymentUrl: string } | null }}
 */
export function validateSubmissionPayload(body) {
  const data = asPlainObject(body);
  const errors = {};

  // --- Anggota / tim ---
  let rawMembers = '';
  if (Array.isArray(data.members)) {
    if (data.members.some((item) => typeof item !== 'string')) {
      errors.members = 'Nama anggota atau tim tidak valid.';
    }
    rawMembers = data.members.filter((item) => typeof item === 'string').join('\n');
  } else if (typeof data.members === 'string') {
    rawMembers = data.members;
  } else if (data.members !== undefined && data.members !== null) {
    errors.members = 'Nama anggota atau tim tidak valid.';
  }

  const cleanMembers = sanitizePlainText(rawMembers, { multiline: true, maxLength: 4000 });
  const members = parseMemberNames(cleanMembers);

  if (!errors.members) {
    if (members.length === 0) {
      errors.members = 'Nama anggota atau tim wajib diisi.';
    } else if (members.some((name) => name.length > 80)) {
      errors.members = 'Setiap nama maksimal 80 karakter.';
    }
  }

  // --- Asal sekolah / instansi ---
  const rawInstitution = typeof data.institution === 'string' ? data.institution : '';
  const institution = sanitizePlainText(rawInstitution, { multiline: false, maxLength: 1000 });
  if (!institution) {
    errors.institution = 'Asal sekolah atau instansi wajib diisi.';
  } else if (institution.length < 2) {
    errors.institution = 'Nama sekolah atau instansi terlalu pendek.';
  } else if (institution.length > 100) {
    errors.institution = 'Nama sekolah atau instansi maksimal 100 karakter.';
  }

  // --- Link YouTube ---
  const rawYoutube = typeof data.youtubeUrl === 'string' ? data.youtubeUrl.trim() : '';
  const youtube = parseYouTubeUrl(rawYoutube);
  if (!youtube.valid) {
    errors.youtubeUrl = youtube.error;
  }

  // --- Link Repository GitHub ---
  const github = validateLinkField(
    readLinkField(data, 'githubUrl', 'github_url'),
    parseGithubUrl,
    GITHUB_FORMAT_ERROR,
  );
  if (!github.valid) {
    errors.githubUrl = github.error;
  }

  // --- Link Deployment / Demo Live ---
  const deployment = validateLinkField(
    readLinkField(data, 'deploymentUrl', 'deployment_url'),
    parseDeploymentUrl,
    DEPLOYMENT_FORMAT_ERROR,
  );
  if (!deployment.valid) {
    errors.deploymentUrl = deployment.error;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, record: null };
  }

  return {
    valid: true,
    errors: {},
    record: {
      members,
      institution,
      youtubeId: youtube.videoId,
      youtubeUrl: youtube.canonicalUrl,
      githubUrl: github.url,
      deploymentUrl: deployment.url,
    },
  };
}

/**
 * Validasi ketat payload penilaian 5 kriteria di backend:
 * - kelima kriteria wajib ada, bertipe angka, bilangan bulat 0–100
 * - catatan opsional, berupa teks, maksimal 500 karakter, dan dibersihkan dari HTML
 *
 * @param {unknown} body
 * @returns {{ valid: boolean, errors: Record<string, string>, payload: { scores: Record<string, number>, note: string } | null }}
 */
export function validateScorePayload(body) {
  const data = asPlainObject(body);
  const rawScores =
    data.scores && typeof data.scores === 'object' && !Array.isArray(data.scores) ? data.scores : null;

  const errors = {};
  const scores = {};

  for (const key of SCORE_CRITERIA_KEYS) {
    const value = rawScores ? rawScores[key] : undefined;

    if (value === undefined || value === null || value === '') {
      errors[key] = 'Nilai wajib diisi.';
    } else if (typeof value !== 'number' || !Number.isFinite(value)) {
      errors[key] = 'Nilai harus berupa angka 0–100.';
    } else if (value < SCORE_MIN || value > SCORE_MAX) {
      errors[key] = 'Nilai harus di antara 0 dan 100.';
    } else if (!Number.isInteger(value)) {
      errors[key] = 'Gunakan bilangan bulat 0–100.';
    } else {
      scores[key] = value;
    }
  }

  let note = '';
  const rawNote = data.note;
  if (rawNote !== undefined && rawNote !== null) {
    if (typeof rawNote !== 'string') {
      errors.note = 'Catatan harus berupa teks.';
    } else {
      const cleanNote = sanitizePlainText(rawNote, { multiline: true, maxLength: 5000 });
      if (cleanNote.length > SCORE_NOTE_MAX_LENGTH) {
        errors.note = `Catatan maksimal ${SCORE_NOTE_MAX_LENGTH} karakter.`;
      } else {
        note = cleanNote;
      }
    }
  }

  const valid = Object.keys(errors).length === 0;

  return {
    valid,
    errors,
    payload: valid
      ? {
          scores: {
            liveDemo: scores.liveDemo,
            technical: scores.technical,
            functionality: scores.functionality,
            presentation: scores.presentation,
            uiux: scores.uiux,
          },
          note,
        }
      : null,
  };
}
