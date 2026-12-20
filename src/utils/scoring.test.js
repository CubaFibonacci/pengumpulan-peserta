import { describe, expect, it } from 'vitest';
import {
  calculateScoreSummary,
  createScoreDraft,
  DEFAULT_CRITERION_SCORE,
  formatAverageScore,
  getScoreTone,
  MAX_TOTAL_SCORE,
  normalizeScoreRecord,
  parseCriterionScore,
  SCORE_CRITERIA,
  SCORE_CRITERION_KEYS,
  SCORE_NOTE_MAX_LENGTH,
  summarizeScoreDraft,
  validateScoreDraft,
  validateScorePayload,
} from './scoring';

const VALID_SCORES = {
  liveDemo: 92,
  technical: 88,
  functionality: 90,
  presentation: 87,
  uiux: 89,
};

describe('SCORE_CRITERIA', () => {
  it('memuat lima kriteria penilaian berurutan', () => {
    expect(SCORE_CRITERIA).toHaveLength(5);
    expect(SCORE_CRITERION_KEYS).toEqual([
      'liveDemo',
      'technical',
      'functionality',
      'presentation',
      'uiux',
    ]);
    expect(SCORE_CRITERIA.map((item) => item.label)).toEqual([
      'Demonstrasi Live & Eksekusi Agen AI',
      'Penguasaan Teknis & Tanya Jawab',
      'Fungsionalitas & Stabilitas Aplikasi',
      'Kualitas Presentasi & Pitch Deck',
      'UI/UX & Kesiapan Pengguna',
    ]);
    expect(MAX_TOTAL_SCORE).toBe(500);
  });
});

describe('parseCriterionScore', () => {
  it('menerima bilangan bulat 0–100 termasuk batas bawah dan atas', () => {
    expect(parseCriterionScore(0)).toEqual({ value: 0, error: '' });
    expect(parseCriterionScore(100)).toEqual({ value: 100, error: '' });
    expect(parseCriterionScore('85')).toEqual({ value: 85, error: '' });
    expect(parseCriterionScore(' 75 ')).toEqual({ value: 75, error: '' });
  });

  it('menolak isian kosong', () => {
    expect(parseCriterionScore('').error).toBe('Nilai wajib diisi.');
    expect(parseCriterionScore('   ').error).toBe('Nilai wajib diisi.');
    expect(parseCriterionScore(null).error).toBe('Nilai wajib diisi.');
    expect(parseCriterionScore(undefined).error).toBe('Nilai wajib diisi.');
  });

  it('menolak teks yang bukan angka', () => {
    expect(parseCriterionScore('abc').error).toBe('Masukkan angka bulat 0–100.');
    expect(parseCriterionScore('90 poin').error).toBe('Masukkan angka bulat 0–100.');
    expect(parseCriterionScore('1e2').error).toBe('Masukkan angka bulat 0–100.');
    expect(parseCriterionScore(Number.NaN).error).toBe('Masukkan angka bulat 0–100.');
  });

  it('menolak nilai di luar rentang 0–100', () => {
    expect(parseCriterionScore(-1).error).toBe('Nilai harus di antara 0 dan 100.');
    expect(parseCriterionScore(101).error).toBe('Nilai harus di antara 0 dan 100.');
    expect(parseCriterionScore('150').error).toBe('Nilai harus di antara 0 dan 100.');
  });

  it('menolak bilangan desimal', () => {
    expect(parseCriterionScore('85,5').error).toBe('Gunakan bilangan bulat 0–100.');
    expect(parseCriterionScore(85.5).error).toBe('Gunakan bilangan bulat 0–100.');
  });
});

describe('createScoreDraft', () => {
  it('memakai nilai awal default untuk karya yang belum dinilai', () => {
    expect(createScoreDraft(null)).toEqual({
      liveDemo: String(DEFAULT_CRITERION_SCORE),
      technical: String(DEFAULT_CRITERION_SCORE),
      functionality: String(DEFAULT_CRITERION_SCORE),
      presentation: String(DEFAULT_CRITERION_SCORE),
      uiux: String(DEFAULT_CRITERION_SCORE),
      note: '',
    });
  });

  it('memuat ulang skor dan catatan tersimpan', () => {
    expect(
      createScoreDraft({ scores: VALID_SCORES, note: 'Bagus sekali' }),
    ).toEqual({
      liveDemo: '92',
      technical: '88',
      functionality: '90',
      presentation: '87',
      uiux: '89',
      note: 'Bagus sekali',
    });
  });
});

describe('validateScoreDraft', () => {
  it('mengembalikan payload bersih bila semua kriteria valid', () => {
    const result = validateScoreDraft({
      liveDemo: '92',
      technical: '88',
      functionality: '90',
      presentation: '87',
      uiux: '89',
      note: '  Demo lancar.  ',
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.payload).toEqual({ scores: VALID_SCORES, note: 'Demo lancar.' });
  });

  it('menandai setiap kriteria yang bermasalah', () => {
    const result = validateScoreDraft({
      liveDemo: '',
      technical: '120',
      functionality: '8,5',
      presentation: '80',
      uiux: 'abc',
      note: '',
    });

    expect(result.valid).toBe(false);
    expect(result.payload).toBeNull();
    expect(result.errors).toEqual({
      liveDemo: 'Nilai wajib diisi.',
      technical: 'Nilai harus di antara 0 dan 100.',
      functionality: 'Gunakan bilangan bulat 0–100.',
      uiux: 'Masukkan angka bulat 0–100.',
    });
  });

  it('menolak catatan yang melebihi batas karakter', () => {
    const result = validateScoreDraft({
      ...VALID_SCORES,
      note: 'a'.repeat(SCORE_NOTE_MAX_LENGTH + 1),
    });

    expect(result.valid).toBe(false);
    expect(result.errors.note).toBe(`Catatan maksimal ${SCORE_NOTE_MAX_LENGTH} karakter.`);
  });

  it('catatan opsional boleh kosong', () => {
    const result = validateScoreDraft({ ...VALID_SCORES, note: '   ' });
    expect(result.valid).toBe(true);
    expect(result.payload.note).toBe('');
  });
});

describe('validateScorePayload', () => {
  it('menerima payload angka yang valid', () => {
    const result = validateScorePayload({ scores: VALID_SCORES, note: 'Mantap' });
    expect(result.valid).toBe(true);
    expect(result.payload).toEqual({ scores: VALID_SCORES, note: 'Mantap' });
  });

  it('menolak payload yang tidak lengkap atau bertipe salah', () => {
    const result = validateScorePayload({
      scores: { liveDemo: '92', technical: 88.5, functionality: -1 },
      note: 123,
    });

    expect(result.valid).toBe(false);
    expect(result.fieldErrors).toMatchObject({
      liveDemo: 'Masukkan angka bulat 0–100.',
      technical: 'Gunakan bilangan bulat 0–100.',
      functionality: 'Nilai harus di antara 0 dan 100.',
      presentation: 'Nilai wajib diisi.',
      uiux: 'Nilai wajib diisi.',
    });
    expect(validateScorePayload(null).valid).toBe(false);
  });
});

describe('calculateScoreSummary', () => {
  it('menghitung total dan rata-rata dari lima kriteria', () => {
    expect(calculateScoreSummary(VALID_SCORES)).toEqual({ total: 446, average: 89.2 });
  });

  it('mendukung skor nol dan seratus', () => {
    expect(
      calculateScoreSummary({
        liveDemo: 0,
        technical: 0,
        functionality: 0,
        presentation: 0,
        uiux: 0,
      }),
    ).toEqual({ total: 0, average: 0 });

    expect(
      calculateScoreSummary({
        liveDemo: 100,
        technical: 100,
        functionality: 100,
        presentation: 100,
        uiux: 100,
      }),
    ).toEqual({ total: 500, average: 100 });
  });

  it('mengembalikan null bila ada nilai hilang atau tidak valid', () => {
    expect(calculateScoreSummary(null)).toBeNull();
    expect(calculateScoreSummary({ ...VALID_SCORES, uiux: undefined })).toBeNull();
    expect(calculateScoreSummary({ ...VALID_SCORES, uiux: 101 })).toBeNull();
    expect(calculateScoreSummary({ ...VALID_SCORES, uiux: 80.5 })).toBeNull();
  });
});

describe('summarizeScoreDraft', () => {
  it('menghitung ringkasan real-time saat semua kriteria terisi', () => {
    expect(summarizeScoreDraft(VALID_SCORES)).toEqual({
      total: 446,
      average: 89.2,
      completed: 5,
      isComplete: true,
    });
  });

  it('mengabaikan kriteria yang belum valid dan menandai belum lengkap', () => {
    expect(
      summarizeScoreDraft({
        liveDemo: '80',
        technical: '',
        functionality: '90',
        presentation: 'abc',
        uiux: '100',
      }),
    ).toEqual({
      total: 270,
      average: 54,
      completed: 3,
      isComplete: false,
    });
  });
});

describe('normalizeScoreRecord', () => {
  it('menormalkan record yang valid', () => {
    expect(
      normalizeScoreRecord({
        submissionId: ' demo-1 ',
        scores: VALID_SCORES,
        note: '  Hebat  ',
        updatedAt: '2026-12-20T03:30:00.000Z',
      }),
    ).toEqual({
      submissionId: 'demo-1',
      scores: VALID_SCORES,
      note: 'Hebat',
      updatedAt: '2026-12-20T03:30:00.000Z',
    });
  });

  it('menolak record rusak', () => {
    expect(normalizeScoreRecord(null)).toBeNull();
    expect(normalizeScoreRecord({ scores: VALID_SCORES, updatedAt: '2026-12-20T03:30:00Z' })).toBeNull();
    expect(
      normalizeScoreRecord({ submissionId: 'x', scores: { liveDemo: 10 }, updatedAt: '2026-12-20T03:30:00Z' }),
    ).toBeNull();
    expect(
      normalizeScoreRecord({ submissionId: 'x', scores: VALID_SCORES, updatedAt: 'bukan-tanggal' }),
    ).toBeNull();
  });
});

describe('format & tone', () => {
  it('memformat rata-rata satu angka desimal gaya Indonesia', () => {
    expect(formatAverageScore(89.2)).toBe('89,2');
    expect(formatAverageScore(85)).toBe('85,0');
    expect(formatAverageScore(null)).toBe('—');
  });

  it('menentukan tone rata-rata', () => {
    expect(getScoreTone(85)).toBe('high');
    expect(getScoreTone(84.9)).toBe('mid');
    expect(getScoreTone(70)).toBe('mid');
    expect(getScoreTone(69.9)).toBe('low');
    expect(getScoreTone(null)).toBe('none');
  });
});
