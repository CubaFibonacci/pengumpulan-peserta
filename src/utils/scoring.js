/**
 * Aturan, validasi, dan perhitungan penilaian juri PADECO 2026.
 * Setiap kriteria diberi skor bilangan bulat 0–100; total maksimal 500.
 */

export const SCORE_MIN = 0;
export const SCORE_MAX = 100;
export const DEFAULT_CRITERION_SCORE = 75;
export const SCORE_NOTE_MAX_LENGTH = 500;

/**
 * Lima kriteria penilaian resmi. Urutan di sini dipakai di modal penilaian
 * admin maupun di modal detail peserta publik.
 */
export const SCORE_CRITERIA = [
  {
    key: 'liveDemo',
    label: 'Demonstrasi Live & Eksekusi Agen AI',
    shortLabel: 'Demonstrasi Live',
    description: 'Kelancaran demo langsung dan kemampuan agen AI menjalankan tugas.',
  },
  {
    key: 'technical',
    label: 'Penguasaan Teknis & Tanya Jawab',
    shortLabel: 'Penguasaan Teknis',
    description: 'Pemahaman solusi, arsitektur, dan ketangguhan saat sesi tanya jawab.',
  },
  {
    key: 'functionality',
    label: 'Fungsionalitas & Stabilitas Aplikasi',
    shortLabel: 'Fungsionalitas',
    description: 'Kesesuaian fitur dengan kebutuhan serta kestabilan aplikasi saat diuji.',
  },
  {
    key: 'presentation',
    label: 'Kualitas Presentasi & Pitch Deck',
    shortLabel: 'Presentasi',
    description: 'Kejelasan alur presentasi, kualitas materi, dan kekuatan pitch.',
  },
  {
    key: 'uiux',
    label: 'UI/UX & Kesiapan Pengguna',
    shortLabel: 'UI/UX',
    description: 'Pengalaman pengguna, desain antarmuka, dan kesiapan produk digunakan.',
  },
];

export const SCORE_CRITERION_KEYS = SCORE_CRITERIA.map((criterion) => criterion.key);
export const MAX_TOTAL_SCORE = SCORE_MAX * SCORE_CRITERIA.length;

const averageFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const plainFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const INTEGER_PATTERN = /^-?\d+(?:[.,]\d+)?$/;

/**
 * Memformat rata-rata skor dengan satu angka desimal gaya Indonesia (mis. "89,2").
 *
 * @param {number} value
 * @returns {string}
 */
export function formatAverageScore(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return averageFormatter.format(value);
}

/**
 * Memformat angka skor bulat tanpa nol desimal berlebih (mis. "446").
 *
 * @param {number} value
 * @returns {string}
 */
export function formatScoreNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return plainFormatter.format(value);
}

/**
 * Mengurai isian skor satu kriteria dari input teks/angka/slider.
 * Menerima bilangan bulat 0–100 (koma desimal tetap ditolak sebagai non-bulat).
 *
 * @param {unknown} raw
 * @returns {{ value: number | null, error: string }}
 */
export function parseCriterionScore(raw) {
  if (raw === null || raw === undefined) {
    return { value: null, error: 'Nilai wajib diisi.' };
  }

  const text = typeof raw === 'number' ? String(raw) : String(raw).trim();
  if (text === '') {
    return { value: null, error: 'Nilai wajib diisi.' };
  }

  if (!INTEGER_PATTERN.test(text)) {
    return { value: null, error: 'Masukkan angka bulat 0–100.' };
  }

  const value = Number(text.replace(',', '.'));
  if (!Number.isFinite(value)) {
    return { value: null, error: 'Masukkan angka bulat 0–100.' };
  }

  if (value < SCORE_MIN || value > SCORE_MAX) {
    return { value: null, error: 'Nilai harus di antara 0 dan 100.' };
  }

  if (!Number.isInteger(value)) {
    return { value: null, error: 'Gunakan bilangan bulat 0–100.' };
  }

  return { value, error: '' };
}

/**
 * Nilai awal form penilaian. Jika sudah ada skor tersimpan, pakai nilai itu;
 * jika belum, semua kriteria dimulai dari 75 agar juri bisa langsung menyesuaikan.
 *
 * @param {{ scores?: Record<string, number>, note?: string } | null | undefined} record
 * @returns {{ liveDemo: string, technical: string, functionality: string, presentation: string, uiux: string, note: string }}
 */
export function createScoreDraft(record) {
  const draft = { note: typeof record?.note === 'string' ? record.note : '' };
  SCORE_CRITERION_KEYS.forEach((key) => {
    const value = record?.scores?.[key];
    draft[key] =
      typeof value === 'number' && Number.isFinite(value) ? String(value) : String(DEFAULT_CRITERION_SCORE);
  });
  return draft;
}

/**
 * Memvalidasi draft form (nilai masih berupa string dari input).
 *
 * @param {Record<string, unknown>} draft
 * @returns {{ valid: boolean, errors: Record<string, string>, payload: { scores: Record<string, number>, note: string } | null }}
 */
export function validateScoreDraft(draft) {
  const source = draft && typeof draft === 'object' ? draft : {};
  const errors = {};
  const scores = {};

  SCORE_CRITERION_KEYS.forEach((key) => {
    const { value, error } = parseCriterionScore(source[key]);
    if (error) errors[key] = error;
    else scores[key] = value;
  });

  const note = typeof source.note === 'string' ? source.note.trim() : '';
  if (note.length > SCORE_NOTE_MAX_LENGTH) {
    errors.note = `Catatan maksimal ${SCORE_NOTE_MAX_LENGTH} karakter.`;
  }

  const valid = Object.keys(errors).length === 0;
  return { valid, errors, payload: valid ? { scores, note } : null };
}

/**
 * Validasi lapis kedua untuk data yang akan disimpan (nilai sudah berupa angka).
 *
 * @param {unknown} payload
 * @returns {{ valid: boolean, fieldErrors: Record<string, string>, payload: { scores: Record<string, number>, note: string } | null }}
 */
export function validateScorePayload(payload) {
  const data = payload && typeof payload === 'object' ? payload : {};
  const rawScores = data.scores && typeof data.scores === 'object' ? data.scores : {};
  const draft = { note: typeof data.note === 'string' ? data.note : '' };

  SCORE_CRITERION_KEYS.forEach((key) => {
    const value = rawScores[key];
    if (typeof value === 'number') {
      draft[key] = value;
    } else {
      draft[key] = value === undefined || value === null ? '' : '__bukan_angka__';
    }
  });

  const { valid, errors, payload: normalized } = validateScoreDraft(draft);
  return { valid, fieldErrors: errors, payload: normalized };
}

/**
 * Ringkasan total & rata-rata dari skor lengkap yang valid.
 * Mengembalikan null bila ada kriteria yang hilang/tidak valid.
 *
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {{ total: number, average: number } | null}
 */
export function calculateScoreSummary(scores) {
  if (!scores || typeof scores !== 'object') return null;

  let total = 0;
  for (const key of SCORE_CRITERION_KEYS) {
    const value = scores[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < SCORE_MIN || value > SCORE_MAX) {
      return null;
    }
    total += value;
  }

  return { total, average: total / SCORE_CRITERIA.length };
}

/**
 * Ringkasan langsung (real-time) dari draft form. Kriteria yang belum valid
 * tidak diikutkan ke total, dan `isComplete` menandai apakah kelima kriteria siap.
 *
 * @param {Record<string, unknown>} draft
 * @returns {{ total: number, average: number, completed: number, isComplete: boolean }}
 */
export function summarizeScoreDraft(draft) {
  const source = draft && typeof draft === 'object' ? draft : {};
  let total = 0;
  let completed = 0;

  SCORE_CRITERION_KEYS.forEach((key) => {
    const { value, error } = parseCriterionScore(source[key]);
    if (!error) {
      total += value;
      completed += 1;
    }
  });

  return {
    total,
    average: total / SCORE_CRITERIA.length,
    completed,
    isComplete: completed === SCORE_CRITERIA.length,
  };
}

/**
 * Menormalkan satu record penilaian dari API/database.
 * Record rusak atau tidak lengkap diabaikan (null).
 *
 * @param {unknown} raw
 * @returns {{ submissionId: string, scores: Record<string, number>, note: string, updatedAt: string } | null}
 */
export function normalizeScoreRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const submissionId = typeof raw.submissionId === 'string' ? raw.submissionId.trim() : '';
  if (!submissionId) return null;

  const summary = calculateScoreSummary(raw.scores);
  if (!summary) return null;

  const scores = {};
  SCORE_CRITERION_KEYS.forEach((key) => {
    scores[key] = raw.scores[key];
  });

  const updatedDate = new Date(raw.updatedAt);
  if (Number.isNaN(updatedDate.getTime())) return null;

  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, SCORE_NOTE_MAX_LENGTH) : '';

  return {
    submissionId,
    scores,
    note,
    updatedAt: updatedDate.toISOString(),
  };
}

/**
 * Warna/tone ringkas untuk rata-rata skor (dipakai chip & badge UI).
 *
 * @param {number | null | undefined} average
 * @returns {'high' | 'mid' | 'low' | 'none'}
 */
export function getScoreTone(average) {
  if (typeof average !== 'number' || !Number.isFinite(average)) return 'none';
  if (average >= 85) return 'high';
  if (average >= 70) return 'mid';
  return 'low';
}
