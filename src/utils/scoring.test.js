import { describe, expect, it } from 'vitest';
import {
  calculateFinalScore,
  calculateScoreSummary,
  calculateSession1Score,
  calculateWeightedScore,
  createScoreDraft,
  createSessionDraft,
  DEFAULT_CRITERION_SCORE,
  formatAverageScore,
  getScoreStatus,
  getScoreStatusLabel,
  getScoreTone,
  MAX_TOTAL_SCORE,
  normalizeScoreRecord,
  parseCriterionScore,
  SCORE_CRITERIA,
  SCORE_CRITERION_KEYS,
  SCORE_NOTE_MAX_LENGTH,
  SESSION1_CRITERIA,
  SESSION1_CRITERION_KEYS,
  SESSION1_MAX_WEIGHT,
  SESSION1_WEIGHTS,
  SESSION2_CRITERIA,
  SESSION2_CRITERION_KEYS,
  SESSION2_MAX_WEIGHT,
  SESSION2_WEIGHTS,
  summarizeScoreDraft,
  summarizeSessionDraft,
  validateScoreDraft,
  validateScorePayload,
  validateSessionDraft,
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
  it('menormalkan record legacy menjadi bentuk admin dengan skor di sesi 2', () => {
    expect(
      normalizeScoreRecord({
        submissionId: ' demo-1 ',
        scores: VALID_SCORES,
        note: '  Hebat  ',
        updatedAt: '2026-12-20T03:30:00.000Z',
      }),
    ).toEqual({
      submissionId: 'demo-1',
      session1: null,
      session2: {
        scores: VALID_SCORES,
        note: 'Hebat',
        updatedAt: '2026-12-20T03:30:00.000Z',
      },
      updatedAt: '2026-12-20T03:30:00.000Z',
    });
  });

  it('menormalkan record admin 2 sesi dan memakai updatedAt terbaru', () => {
    const record = normalizeScoreRecord({
      submissionId: ' sub-1 ',
      session1: {
        scores: { liveDemo: 80, functionality: 75, uiux: 90 },
        note: '  Kurasi.  ',
        updatedAt: '2026-12-20T05:00:00.000Z',
      },
      session2: {
        scores: VALID_SCORES,
        note: 'Final.',
        updatedAt: '2026-12-20T03:30:00.000Z',
      },
      updatedAt: '2026-12-20T03:30:00.000Z',
    });

    expect(record).toEqual({
      submissionId: 'sub-1',
      session1: {
        scores: { liveDemo: 80, functionality: 75, uiux: 90 },
        note: 'Kurasi.',
        updatedAt: '2026-12-20T05:00:00.000Z',
      },
      session2: {
        scores: VALID_SCORES,
        note: 'Final.',
        updatedAt: '2026-12-20T03:30:00.000Z',
      },
      updatedAt: '2026-12-20T05:00:00.000Z',
    });
  });

  it('mengabaikan entri sesi yang rusak selama masih ada sesi valid', () => {
    expect(
      normalizeScoreRecord({
        submissionId: 'sub-1',
        session1: { scores: { liveDemo: 80 }, note: '', updatedAt: '2026-12-20T05:00:00.000Z' },
        session2: { scores: VALID_SCORES, note: 'Final.', updatedAt: '2026-12-20T03:30:00.000Z' },
      }),
    ).toMatchObject({
      submissionId: 'sub-1',
      session1: null,
      session2: { scores: VALID_SCORES },
      updatedAt: '2026-12-20T03:30:00.000Z',
    });

    expect(
      normalizeScoreRecord({
        submissionId: 'sub-1',
        session1: {
          scores: { liveDemo: 80, functionality: 75, uiux: 90 },
          note: '',
          updatedAt: 'bukan-tanggal',
        },
        session2: null,
      }),
    ).toBeNull();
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
    expect(
      normalizeScoreRecord({ submissionId: 'x', session1: null, session2: null }),
    ).toBeNull();
  });
});

describe('kriteria & bobot 2 sesi', () => {
  it('Sesi 1 (Kurasi) memuat 3 kriteria dengan total bobot 60%', () => {
    expect(SESSION1_CRITERIA).toHaveLength(3);
    expect(SESSION1_CRITERION_KEYS).toEqual(['liveDemo', 'functionality', 'uiux']);
    expect(SESSION1_CRITERIA.map((item) => [item.key, item.weight])).toEqual([
      ['liveDemo', 30],
      ['functionality', 20],
      ['uiux', 10],
    ]);
    expect(SESSION1_WEIGHTS).toEqual({ liveDemo: 30, functionality: 20, uiux: 10 });
    expect(SESSION1_MAX_WEIGHT).toBe(60);
  });

  it('Sesi 2 (Final) memuat 5 kriteria dengan total bobot 100%', () => {
    expect(SESSION2_CRITERIA).toHaveLength(5);
    expect(SESSION2_CRITERION_KEYS).toEqual([
      'liveDemo',
      'functionality',
      'uiux',
      'technical',
      'presentation',
    ]);
    expect(SESSION2_CRITERIA.map((item) => [item.key, item.weight])).toEqual([
      ['liveDemo', 30],
      ['functionality', 20],
      ['uiux', 10],
      ['technical', 25],
      ['presentation', 15],
    ]);
    expect(SESSION2_CRITERIA.map((item) => item.label)).toEqual([
      'Demonstrasi Live & Eksekusi Agen AI',
      'Fungsionalitas & Stabilitas Aplikasi',
      'UI/UX & Kesiapan Pengguna',
      'Penguasaan Teknis & Tanya Jawab',
      'Kualitas Presentasi & Pitch Deck (10 menit)',
    ]);
    expect(SESSION2_WEIGHTS).toEqual({
      liveDemo: 30,
      functionality: 20,
      uiux: 10,
      technical: 25,
      presentation: 15,
    });
    expect(SESSION2_MAX_WEIGHT).toBe(100);
  });
});

describe('calculateWeightedScore, calculateSession1Score, calculateFinalScore', () => {
  it('menghitung skor berbobot Sesi 1 berskala 0–100', () => {
    const summary = calculateWeightedScore(VALID_SCORES, SESSION1_CRITERIA);
    expect(summary.weighted).toBeCloseTo(54.5, 5);
    expect(summary.maxWeight).toBe(60);
    expect(summary.score).toBeCloseTo(90.8333333333, 5);
    expect(calculateSession1Score(VALID_SCORES)).toBeCloseTo(90.8333333333, 5);
  });

  it('menghitung skor berbobot Final Sesi 2 berskala 0–100', () => {
    const summary = calculateWeightedScore(VALID_SCORES, SESSION2_CRITERIA);
    expect(summary.weighted).toBeCloseTo(89.55, 5);
    expect(summary.maxWeight).toBe(100);
    expect(summary.score).toBeCloseTo(89.55, 5);
    expect(calculateFinalScore(VALID_SCORES)).toBeCloseTo(89.55, 5);
  });

  it('mendukung skor nol dan seratus', () => {
    const zeros = {
      liveDemo: 0,
      technical: 0,
      functionality: 0,
      presentation: 0,
      uiux: 0,
    };
    const hundreds = {
      liveDemo: 100,
      technical: 100,
      functionality: 100,
      presentation: 100,
      uiux: 100,
    };
    expect(calculateSession1Score(zeros)).toBe(0);
    expect(calculateFinalScore(zeros)).toBe(0);
    expect(calculateSession1Score(hundreds)).toBe(100);
    expect(calculateFinalScore(hundreds)).toBe(100);
    expect(calculateWeightedScore(hundreds, SESSION1_CRITERIA)).toEqual({
      weighted: 60,
      maxWeight: 60,
      score: 100,
    });
    expect(calculateWeightedScore(hundreds, SESSION2_CRITERIA)).toEqual({
      weighted: 100,
      maxWeight: 100,
      score: 100,
    });
  });

  it('mengembalikan null bila ada kriteria hilang atau tidak valid', () => {
    expect(calculateSession1Score(null)).toBeNull();
    expect(calculateSession1Score({ ...VALID_SCORES, uiux: undefined })).toBeNull();
    expect(calculateSession1Score({ ...VALID_SCORES, liveDemo: 101 })).toBeNull();
    expect(calculateFinalScore(null)).toBeNull();
    expect(calculateFinalScore({ ...VALID_SCORES, uiux: 80.5 })).toBeNull();
    expect(calculateFinalScore({ ...VALID_SCORES, presentation: '80' })).toBeNull();
    expect(calculateWeightedScore(null, SESSION2_CRITERIA)).toBeNull();
    expect(calculateWeightedScore(VALID_SCORES, [])).toBeNull();
    expect(calculateWeightedScore(VALID_SCORES, [{ key: 'liveDemo', weight: 0 }])).toBeNull();
  });
});

describe('createSessionDraft', () => {
  it('memakai nilai default 75 untuk tiap kriteria sesuai sesi', () => {
    expect(createSessionDraft(null, 1)).toEqual({
      liveDemo: String(DEFAULT_CRITERION_SCORE),
      functionality: String(DEFAULT_CRITERION_SCORE),
      uiux: String(DEFAULT_CRITERION_SCORE),
      note: '',
    });
    expect(createSessionDraft(null, 2)).toEqual({
      liveDemo: String(DEFAULT_CRITERION_SCORE),
      functionality: String(DEFAULT_CRITERION_SCORE),
      uiux: String(DEFAULT_CRITERION_SCORE),
      technical: String(DEFAULT_CRITERION_SCORE),
      presentation: String(DEFAULT_CRITERION_SCORE),
      note: '',
    });
  });

  it('memuat ulang nilai dan catatan tersimpan sesuai sesi', () => {
    expect(
      createSessionDraft(
        { scores: { liveDemo: 80, functionality: 85, uiux: 90 }, note: 'Kurasi' },
        1,
      ),
    ).toEqual({
      liveDemo: '80',
      functionality: '85',
      uiux: '90',
      note: 'Kurasi',
    });
    expect(createSessionDraft({ scores: VALID_SCORES, note: 'Final' }, 2)).toEqual({
      liveDemo: '92',
      functionality: '90',
      uiux: '89',
      technical: '88',
      presentation: '87',
      note: 'Final',
    });
  });

  it('Sesi 2 memakai prefill Sesi 1 hanya untuk kriteria yang belum terisi', () => {
    const fallback = {
      scores: { liveDemo: 80, functionality: 85, uiux: 90 },
    };
    expect(createSessionDraft(null, 2, fallback)).toEqual({
      liveDemo: '80',
      functionality: '85',
      uiux: '90',
      technical: String(DEFAULT_CRITERION_SCORE),
      presentation: String(DEFAULT_CRITERION_SCORE),
      note: '',
    });
    expect(
      createSessionDraft(
        {
          scores: { liveDemo: 88, functionality: 84, uiux: 91, technical: 76, presentation: 70 },
          note: 'Final',
        },
        2,
        fallback,
      ),
    ).toEqual({
      liveDemo: '88',
      functionality: '84',
      uiux: '91',
      technical: '76',
      presentation: '70',
      note: 'Final',
    });
  });
});

describe('validateSessionDraft', () => {
  it('mengembalikan payload bersih Sesi 1 & Sesi 2', () => {
    expect(
      validateSessionDraft(
        { liveDemo: '80', functionality: '75', uiux: '90', note: '  Kurasi.  ', technical: 'x' },
        1,
      ),
    ).toEqual({
      valid: true,
      errors: {},
      payload: {
        session: 1,
        scores: { liveDemo: 80, functionality: 75, uiux: 90 },
        note: 'Kurasi.',
      },
    });

    expect(
      validateSessionDraft(
        {
          liveDemo: '92',
          functionality: '90',
          uiux: '89',
          technical: '88',
          presentation: '87',
          note: '   ',
        },
        2,
      ),
    ).toEqual({
      valid: true,
      errors: {},
      payload: {
        session: 2,
        scores: VALID_SCORES,
        note: '',
      },
    });
  });

  it('menandai kriteria bermasalah dan sesi tidak valid', () => {
    const s1 = validateSessionDraft(
      { liveDemo: '', functionality: '120', uiux: '8,5', note: '' },
      1,
    );
    expect(s1.valid).toBe(false);
    expect(s1.payload).toBeNull();
    expect(s1.errors).toEqual({
      liveDemo: 'Nilai wajib diisi.',
      functionality: 'Nilai harus di antara 0 dan 100.',
      uiux: 'Gunakan bilangan bulat 0–100.',
    });

    const s2 = validateSessionDraft(
      { liveDemo: '92', functionality: '90', uiux: '89', technical: '', presentation: 'abc', note: '' },
      2,
    );
    expect(s2.valid).toBe(false);
    expect(s2.errors).toEqual({
      technical: 'Nilai wajib diisi.',
      presentation: 'Masukkan angka bulat 0–100.',
    });

    const badSession = validateSessionDraft({ liveDemo: '80' }, 3);
    expect(badSession).toEqual({
      valid: false,
      errors: { session: 'Sesi penilaian tidak valid.' },
      payload: null,
    });
  });

  it('menolak catatan berlebih dan mengizinkan catatan kosong', () => {
    expect(
      validateSessionDraft(
        { liveDemo: '80', functionality: '75', uiux: '90', note: 'a'.repeat(SCORE_NOTE_MAX_LENGTH + 1) },
        1,
      ).errors.note,
    ).toBe(`Catatan maksimal ${SCORE_NOTE_MAX_LENGTH} karakter.`);

    expect(
      validateSessionDraft({ liveDemo: '80', functionality: '75', uiux: '90' }, 1).payload.note,
    ).toBe('');
  });
});

describe('summarizeSessionDraft', () => {
  it('menghitung ringkasan real-time Sesi 1 saat semua kriteria terisi', () => {
    const summary = summarizeSessionDraft(
      { liveDemo: '92', functionality: '90', uiux: '89', technical: 'abc', presentation: '' },
      1,
    );
    expect(summary.weighted).toBeCloseTo(54.5, 5);
    expect(summary.maxWeight).toBe(60);
    expect(summary.score).toBeCloseTo(90.8333333333, 5);
    expect(summary.completed).toBe(3);
    expect(summary.isComplete).toBe(true);
    expect(summary.criteriaCount).toBe(3);
  });

  it('mengabaikan kriteria belum valid dan menandai belum lengkap pada Sesi 2', () => {
    const summary = summarizeSessionDraft(
      { liveDemo: '80', functionality: '90', uiux: '100', technical: '', presentation: 'abc' },
      2,
    );
    expect(summary).toEqual({
      weighted: 52,
      maxWeight: 100,
      score: 52,
      completed: 3,
      isComplete: false,
      criteriaCount: 5,
    });
  });

  it('aman untuk draft kosong', () => {
    expect(summarizeSessionDraft(null, 1)).toEqual({
      weighted: 0,
      maxWeight: 60,
      score: 0,
      completed: 0,
      isComplete: false,
      criteriaCount: 3,
    });
  });
});

describe('getScoreStatus & label', () => {
  const s1Record = {
    submissionId: 'sub-1',
    session1: {
      scores: { liveDemo: 80, functionality: 75, uiux: 90 },
      note: '',
      updatedAt: '2026-12-20T03:00:00.000Z',
    },
    session2: null,
    updatedAt: '2026-12-20T03:00:00.000Z',
  };
  const finalRecord = {
    submissionId: 'sub-1',
    session1: null,
    session2: { scores: VALID_SCORES, note: '', updatedAt: '2026-12-20T04:00:00.000Z' },
    updatedAt: '2026-12-20T04:00:00.000Z',
  };

  it('menentukan status final, session1, dan unscored', () => {
    expect(getScoreStatus(null)).toBe('unscored');
    expect(getScoreStatus({})).toBe('unscored');
    expect(getScoreStatus(s1Record)).toBe('session1');
    expect(getScoreStatus(finalRecord)).toBe('final');
    expect(
      getScoreStatus({ ...finalRecord, session1: s1Record.session1 }),
    ).toBe('final');
    expect(
      getScoreStatus({
        submissionId: 'sub-1',
        scores: VALID_SCORES,
        note: '',
        updatedAt: '2026-12-20T04:00:00.000Z',
      }),
    ).toBe('final');
  });

  it('mengembalikan label status berbahasa Indonesia', () => {
    expect(getScoreStatusLabel('final')).toBe('Final Selesai');
    expect(getScoreStatusLabel('session1')).toBe('Sesi 1 Selesai');
    expect(getScoreStatusLabel('unscored')).toBe('Belum Dinilai');
    expect(getScoreStatusLabel('lainnya')).toBe('Belum Dinilai');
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
