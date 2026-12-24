/**
 * Aturan, validasi, dan perhitungan penilaian juri PADECO 2026.
 * Setiap kriteria diberi skor bilangan bulat 0–100.
 *
 * Sistem penilaian terdiri dari dua sesi:
 * - Sesi 1 (Kurasi): 3 kriteria, total bobot 60%.
 * - Sesi 2 (Final): 5 kriteria, total bobot 100%.
 *
 * Kriteria & fungsi lama (skala total 500) dipertahankan untuk kompatibilitas.
 */

export const SCORE_MIN = 0;
export const SCORE_MAX = 100;
export const DEFAULT_CRITERION_SCORE = 75;
export const SCORE_NOTE_MAX_LENGTH = 500;

/**
 * Lima kriteria penilaian format lama (dipertahankan untuk kompatibilitas).
 * Urutan di sini sama dengan format skor publik lama.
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

/** Sesi 1 — Penilaian Awal / Kurasi (total bobot 60%). */
export const SESSION1_CRITERIA = [
  {
    key: 'liveDemo',
    label: 'Demonstrasi Live & Eksekusi Agen AI',
    shortLabel: 'Demonstrasi Live',
    description: 'Kelancaran demo langsung dan kemampuan agen AI menjalankan tugas.',
    weight: 30,
  },
  {
    key: 'functionality',
    label: 'Fungsionalitas & Stabilitas Aplikasi',
    shortLabel: 'Fungsionalitas',
    description: 'Kesesuaian fitur dengan kebutuhan serta kestabilan aplikasi saat diuji.',
    weight: 20,
  },
  {
    key: 'uiux',
    label: 'UI/UX & Kesiapan Pengguna',
    shortLabel: 'UI/UX',
    description: 'Pengalaman pengguna, desain antarmuka, dan kesiapan produk digunakan.',
    weight: 10,
  },
];

/** Sesi 2 — Penilaian Final (total bobot 100%). */
export const SESSION2_CRITERIA = [
  {
    key: 'liveDemo',
    label: 'Demonstrasi Live & Eksekusi Agen AI',
    shortLabel: 'Demonstrasi Live',
    description: 'Kelancaran demo langsung dan kemampuan agen AI menjalankan tugas.',
    weight: 30,
  },
  {
    key: 'functionality',
    label: 'Fungsionalitas & Stabilitas Aplikasi',
    shortLabel: 'Fungsionalitas',
    description: 'Kesesuaian fitur dengan kebutuhan serta kestabilan aplikasi saat diuji.',
    weight: 20,
  },
  {
    key: 'uiux',
    label: 'UI/UX & Kesiapan Pengguna',
    shortLabel: 'UI/UX',
    description: 'Pengalaman pengguna, desain antarmuka, dan kesiapan produk digunakan.',
    weight: 10,
  },
  {
    key: 'technical',
    label: 'Penguasaan Teknis & Tanya Jawab',
    shortLabel: 'Penguasaan Teknis',
    description: 'Pemahaman solusi, arsitektur, dan ketangguhan saat sesi tanya jawab.',
    weight: 25,
  },
  {
    key: 'presentation',
    label: 'Kualitas Presentasi & Pitch Deck (10 menit)',
    shortLabel: 'Presentasi',
    description: 'Kejelasan alur presentasi, kualitas materi, dan kekuatan pitch.',
    weight: 15,
  },
];

export const SESSION1_CRITERION_KEYS = SESSION1_CRITERIA.map((criterion) => criterion.key);
export const SESSION2_CRITERION_KEYS = SESSION2_CRITERIA.map((criterion) => criterion.key);

export const SESSION1_WEIGHTS = Object.freeze(
  Object.fromEntries(SESSION1_CRITERIA.map((criterion) => [criterion.key, criterion.weight])),
);
export const SESSION2_WEIGHTS = Object.freeze(
  Object.fromEntries(SESSION2_CRITERIA.map((criterion) => [criterion.key, criterion.weight])),
);

export const SESSION1_MAX_WEIGHT = SESSION1_CRITERIA.reduce(
  (total, criterion) => total + criterion.weight,
  0,
);
export const SESSION2_MAX_WEIGHT = SESSION2_CRITERIA.reduce(
  (total, criterion) => total + criterion.weight,
  0,
);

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

function isValidScoreValue(value) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= SCORE_MIN &&
    value <= SCORE_MAX
  );
}

function isValidScoreSet(scores, keys) {
  if (!scores || typeof scores !== 'object') return false;
  return keys.every((key) => isValidScoreValue(scores[key]));
}

function getSessionCriteria(session) {
  if (session === 1) return SESSION1_CRITERIA;
  if (session === 2) return SESSION2_CRITERIA;
  return [];
}

/**
 * Nilai awal form penilaian format lama (5 kriteria).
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
 * Nilai awal form penilaian satu sesi. Default tiap kriteria 75; untuk Sesi 2,
 * tiga kriteria bersama dapat di-prefill dari entri Sesi 1 (fallback) selama
 * entri Sesi 2 belum memiliki nilainya sendiri.
 *
 * @param {{ scores?: Record<string, number>, note?: string } | null | undefined} entry
 * @param {1 | 2} session
 * @param {{ scores?: Record<string, number> } | null | undefined} [fallbackEntry]
 * @returns {Record<string, string>}
 */
export function createSessionDraft(entry, session, fallbackEntry = null) {
  const criteria = getSessionCriteria(session);
  const draft = { note: typeof entry?.note === 'string' ? entry.note : '' };

  for (const criterion of criteria) {
    const ownValue = entry?.scores?.[criterion.key];
    const fallbackValue = fallbackEntry?.scores?.[criterion.key];
    let value = DEFAULT_CRITERION_SCORE;
    if (typeof ownValue === 'number' && Number.isFinite(ownValue)) {
      value = ownValue;
    } else if (typeof fallbackValue === 'number' && Number.isFinite(fallbackValue)) {
      value = fallbackValue;
    }
    draft[criterion.key] = String(value);
  }

  return draft;
}

/**
 * Memvalidasi draft form penilaian format lama (5 kriteria).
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
 * Memvalidasi draft form penilaian untuk satu sesi (1 atau 2).
 *
 * @param {Record<string, unknown>} draft
 * @param {1 | 2} session
 * @returns {{ valid: boolean, errors: Record<string, string>, payload: { session: 1 | 2, scores: Record<string, number>, note: string } | null }}
 */
export function validateSessionDraft(draft, session) {
  const criteria = getSessionCriteria(session);
  if (criteria.length === 0) {
    return {
      valid: false,
      errors: { session: 'Sesi penilaian tidak valid.' },
      payload: null,
    };
  }

  const source = draft && typeof draft === 'object' ? draft : {};
  const errors = {};
  const scores = {};

  criteria.forEach((criterion) => {
    const { value, error } = parseCriterionScore(source[criterion.key]);
    if (error) errors[criterion.key] = error;
    else scores[criterion.key] = value;
  });

  const note = typeof source.note === 'string' ? source.note.trim() : '';
  if (note.length > SCORE_NOTE_MAX_LENGTH) {
    errors.note = `Catatan maksimal ${SCORE_NOTE_MAX_LENGTH} karakter.`;
  }

  const valid = Object.keys(errors).length === 0;
  return { valid, errors, payload: valid ? { session, scores, note } : null };
}

/**
 * Validasi lapis kedua untuk data format lama yang akan disimpan (nilai angka).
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
 * Skor berbobot untuk sekumpulan kriteria (mis. `SESSION1_CRITERIA` atau
 * `SESSION2_CRITERIA`). Mengembalikan null bila ada kriteria hilang/tidak valid.
 *
 * `weighted = Σ(skor × bobot) / 100` (skala 0–maxWeight)
 * `score = weighted / maxWeight × 100` (skala 0–100)
 *
 * @param {Record<string, unknown> | null | undefined} scores
 * @param {Array<{ key: string, weight: number }>} criteria
 * @returns {{ weighted: number, maxWeight: number, score: number } | null}
 */
export function calculateWeightedScore(scores, criteria) {
  if (!scores || typeof scores !== 'object' || !Array.isArray(criteria) || criteria.length === 0) {
    return null;
  }

  let weighted = 0;
  let maxWeight = 0;

  for (const criterion of criteria) {
    if (!criterion || typeof criterion.key !== 'string') return null;
    if (typeof criterion.weight !== 'number' || !Number.isFinite(criterion.weight) || criterion.weight <= 0) {
      return null;
    }
    const value = scores[criterion.key];
    if (!isValidScoreValue(value)) return null;
    weighted += (value * criterion.weight) / 100;
    maxWeight += criterion.weight;
  }

  if (maxWeight <= 0) return null;
  return { weighted, maxWeight, score: (weighted / maxWeight) * 100 };
}

/**
 * Skor Sesi 1 (Kurasi) berskala 0–100:
 * `(liveDemo×30 + functionality×20 + uiux×10) / 60`.
 *
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {number | null}
 */
export function calculateSession1Score(scores) {
  if (!isValidScoreSet(scores, SESSION1_CRITERION_KEYS)) return null;
  return (scores.liveDemo * 30 + scores.functionality * 20 + scores.uiux * 10) / 60;
}

/**
 * Skor Final Sesi 2 berskala 0–100:
 * `(liveDemo×30 + functionality×20 + uiux×10 + technical×25 + presentation×15) / 100`.
 *
 * @param {Record<string, unknown> | null | undefined} scores
 * @returns {number | null}
 */
export function calculateFinalScore(scores) {
  if (!isValidScoreSet(scores, SESSION2_CRITERION_KEYS)) return null;
  return (
    (scores.liveDemo * 30 +
      scores.functionality * 20 +
      scores.uiux * 10 +
      scores.technical * 25 +
      scores.presentation * 15) /
    100
  );
}

/**
 * Ringkasan total & rata-rata dari skor lengkap format lama (5 kriteria).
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
 * Ringkasan langsung (real-time) dari draft form format lama.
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
 * Ringkasan real-time draft penilaian satu sesi: total berbobot (skala
 * 0–maxWeight) dan skor ekuivalen 0–100. Kriteria yang belum valid diabaikan.
 *
 * @param {Record<string, unknown>} draft
 * @param {1 | 2} session
 * @returns {{ weighted: number, maxWeight: number, score: number, completed: number, isComplete: boolean, criteriaCount: number }}
 */
export function summarizeSessionDraft(draft, session) {
  const criteria = getSessionCriteria(session);
  const source = draft && typeof draft === 'object' ? draft : {};
  let weighted = 0;
  let completed = 0;

  for (const criterion of criteria) {
    const { value, error } = parseCriterionScore(source[criterion.key]);
    if (!error) {
      weighted += (value * criterion.weight) / 100;
      completed += 1;
    }
  }

  const maxWeight = criteria.reduce((total, criterion) => total + criterion.weight, 0);
  const score = maxWeight > 0 ? (weighted / maxWeight) * 100 : 0;

  return {
    weighted,
    maxWeight,
    score,
    completed,
    isComplete: criteria.length > 0 && completed === criteria.length,
    criteriaCount: criteria.length,
  };
}

function normalizeSessionEntry(entry, session) {
  if (!entry || typeof entry !== 'object') return null;

  const criteria = getSessionCriteria(session);
  const keys = criteria.map((criterion) => criterion.key);
  if (!isValidScoreSet(entry.scores, keys)) return null;

  const updatedDate = new Date(entry.updatedAt);
  if (Number.isNaN(updatedDate.getTime())) return null;

  const scores = {};
  keys.forEach((key) => {
    scores[key] = entry.scores[key];
  });

  const note =
    typeof entry.note === 'string' ? entry.note.trim().slice(0, SCORE_NOTE_MAX_LENGTH) : '';

  return { scores, note, updatedAt: updatedDate.toISOString() };
}

/**
 * Menormalkan satu record penilaian dari API/database menjadi bentuk admin:
 * `{ submissionId, session1, session2, updatedAt }`.
 *
 * - Record legacy `{ submissionId, scores, note, updatedAt }` dipetakan ke `session2`.
 * - Entri sesi yang tidak valid diabaikan (null).
 * - `updatedAt` level atas diturunkan dari entri valid terbaru.
 * - Bila tidak ada entri sesi valid, mengembalikan null.
 *
 * @param {unknown} raw
 * @returns {{ submissionId: string, session1: { scores: Record<string, number>, note: string, updatedAt: string } | null, session2: { scores: Record<string, number>, note: string, updatedAt: string } | null, updatedAt: string } | null}
 */
export function normalizeScoreRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const submissionId = typeof raw.submissionId === 'string' ? raw.submissionId.trim() : '';
  if (!submissionId) return null;

  const session1 = normalizeSessionEntry(raw.session1, 1);
  const session2 = normalizeSessionEntry(raw.session2, 2);

  if (session1 || session2) {
    const updatedAt = [session1, session2]
      .filter(Boolean)
      .map((entry) => entry.updatedAt)
      .sort()
      .at(-1);
    return { submissionId, session1, session2, updatedAt };
  }

  // Fallback kompatibilitas: record lama 5 kriteria dianggap sebagai Sesi 2.
  if (raw.scores !== undefined) {
    const legacySession2 = normalizeSessionEntry(
      { scores: raw.scores, note: raw.note, updatedAt: raw.updatedAt },
      2,
    );
    if (legacySession2) {
      return {
        submissionId,
        session1: null,
        session2: legacySession2,
        updatedAt: legacySession2.updatedAt,
      };
    }
  }

  return null;
}

/**
 * Status penilaian satu karya: `'final'` (Sesi 2 ada), `'session1'` (baru Sesi 1),
 * atau `'unscored'` (belum dinilai).
 *
 * @param {unknown} record
 * @returns {'final' | 'session1' | 'unscored'}
 */
export function getScoreStatus(record) {
  const normalized = normalizeScoreRecord(record);
  if (!normalized) return 'unscored';
  if (normalized.session2) return 'final';
  if (normalized.session1) return 'session1';
  return 'unscored';
}

/**
 * Label tampilan status penilaian.
 *
 * @param {'final' | 'session1' | 'unscored' | string} status
 * @returns {'Final Selesai' | 'Sesi 1 Selesai' | 'Belum Dinilai'}
 */
export function getScoreStatusLabel(status) {
  if (status === 'final') return 'Final Selesai';
  if (status === 'session1') return 'Sesi 1 Selesai';
  return 'Belum Dinilai';
}

/**
 * Menentukan status penilaian dari record respons API **publik**
 * (`{ status, scores, note, session1, session2 }`).
 *
 * - Memakai `status` yang dikirim server bila tersedia (3 kondisi).
 * - Fallback aman untuk bentuk lama (hanya `scores`) maupun bentuk admin
 *   (`session1`/`session2`) sehingga detail publik tetap benar.
 *
 * @param {unknown} record
 * @returns {'final' | 'session1' | 'unscored'}
 */
export function getPublicScoreStatus(record) {
  if (!record || typeof record !== 'object') return 'unscored';

  if (record.status === 'final' || record.status === 'session1' || record.status === 'unscored') {
    return record.status;
  }

  if (record.session2 && isValidScoreSet(record.session2.scores, SESSION2_CRITERION_KEYS)) {
    return 'final';
  }
  if (isValidScoreSet(record.scores, SESSION2_CRITERION_KEYS)) return 'final';
  if (record.session1 && isValidScoreSet(record.session1.scores, SESSION1_CRITERION_KEYS)) {
    return 'session1';
  }
  return 'unscored';
}

/**
 * Mengambil skor Final (Sesi 2) lima kriteria dari record publik bila ada.
 *
 * @param {unknown} record
 * @returns {Record<string, number> | null}
 */
export function getPublicFinalScores(record) {
  if (!record || typeof record !== 'object') return null;
  const scores = record.session2?.scores ?? record.scores;
  return isValidScoreSet(scores, SESSION2_CRITERION_KEYS) ? scores : null;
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
