import { describe, expect, it } from 'vitest';
import {
  buildScoringRows,
  computeScoringStats,
  filterScoringRows,
  getScoringStatusCounts,
  sortScoringRows,
} from './scoringFilters';

const SUBMISSIONS = [
  {
    id: 'a',
    members: ['Tim Nusantara Creative', 'Raka Pratama'],
    institution: 'SMAN 1 Cilegon',
    youtubeId: 'WhWc3b3KhnY',
    youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
    githubUrl: 'https://github.com/team-kode/agen-ai',
    deploymentUrl: 'https://agen-ai-live.vercel.app',
    createdAt: '2026-12-19T19:42:00+07:00',
  },
  {
    id: 'b',
    members: ['Aisyah Nur Fadhilah'],
    institution: 'MAN 2 Serang',
    youtubeId: 'UXqq0ZvbOnk',
    youtubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
    githubUrl: 'https://github.com/aisyah/nur',
    deploymentUrl: 'https://aisyah-nur.vercel.app',
    createdAt: '2026-12-19T10:15:00+07:00',
  },
  {
    id: 'c',
    members: ['Dewi Lestari Anjani'],
    institution: 'Universitas Al-Khairiyah',
    youtubeId: 'LXb3EKWsInQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    githubUrl: null,
    deploymentUrl: null,
    createdAt: '2026-12-18T20:08:00+07:00',
  },
  {
    id: 'd',
    members: ['Tim Kreasi 24'],
    institution: 'SMK Negeri 1 Cilegon',
    youtubeId: 'R6MlUcmOul8',
    youtubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    githubUrl: null,
    deploymentUrl: null,
    createdAt: '2026-12-18T15:30:00+07:00',
  },
];

const UPDATED_AT = '2026-12-20T09:00:00+07:00';

function makeScore(id, values, note = '') {
  const [liveDemo, technical, functionality, presentation, uiux] = values;
  return {
    submissionId: id,
    scores: { liveDemo, technical, functionality, presentation, uiux },
    note,
    updatedAt: UPDATED_AT,
  };
}

function makeSessionScore(id, { session1 = null, session2 = null } = {}) {
  const entry = (scores, note) =>
    scores ? { scores, note: note ?? '', updatedAt: UPDATED_AT } : null;
  return {
    submissionId: id,
    session1: entry(session1?.scores, session1?.note),
    session2: entry(session2?.scores, session2?.note),
    updatedAt: UPDATED_AT,
  };
}

const LEGACY_SCORES = {
  a: makeScore('a', [92, 88, 90, 87, 89], 'Demo agen AI sangat mulus'), // final 89.55
  b: makeScore('b', [85, 82, 88, 84, 86], 'Fitur lengkap'), // final 84.8
  c: makeScore('c', [78, 75, 80, 82, 79]), // final 78.35
};

const TWO_SESSION_SCORES = {
  a: makeSessionScore('a', {
    session1: {
      scores: { liveDemo: 80, functionality: 75, uiux: 90 },
      note: 'Kurasi rapi',
    },
    session2: {
      scores: { liveDemo: 92, functionality: 90, uiux: 89, technical: 88, presentation: 87 },
      note: 'Final mantap',
    },
  }),
  b: makeSessionScore('b', {
    session1: {
      scores: { liveDemo: 85, functionality: 80, uiux: 90 },
      note: 'Lolos kurasi',
    },
  }),
  c: makeSessionScore('c', {
    session2: {
      scores: { liveDemo: 78, functionality: 80, uiux: 79, technical: 75, presentation: 82 },
    },
  }),
  // d belum dinilai
};

describe('buildScoringRows', () => {
  it('memetakan skor legacy ke Sesi 2, menghitung ringkasan berbobot & peringkat', () => {
    const rows = buildScoringRows(SUBMISSIONS, LEGACY_SCORES);
    const byId = new Map(rows.map((row) => [row.id, row]));

    expect(rows).toHaveLength(4);
    const a = byId.get('a');
    expect(a.session1).toBeNull();
    expect(a.session2).not.toBeNull();
    expect(a.session1Summary).toBeNull();
    expect(a.finalSummary).toMatchObject({ maxWeight: 100 });
    expect(a.finalSummary.weighted).toBeCloseTo(89.55, 5);
    expect(a.summary).toBe(a.finalSummary);
    expect(a.session1Score).toBeNull();
    expect(a.finalScore).toBeCloseTo(89.55, 5);
    expect(a.status).toBe('final');
    expect(a.rank).toBe(1);
    expect(byId.get('b').finalScore).toBeCloseTo(84.8, 5);
    expect(byId.get('b').rank).toBe(2);
    expect(byId.get('c').finalScore).toBeCloseTo(78.35, 5);
    expect(byId.get('c').rank).toBe(3);

    const d = byId.get('d');
    expect(d.summary).toBeNull();
    expect(d.finalSummary).toBeNull();
    expect(d.session1Summary).toBeNull();
    expect(d.score).toBeNull();
    expect(d.session1Score).toBeNull();
    expect(d.finalScore).toBeNull();
    expect(d.rank).toBeNull();
    expect(d.status).toBe('unscored');
  });

  it('menghitung skor Sesi 1 & Final terpisah untuk record 2 sesi', () => {
    const rows = buildScoringRows(SUBMISSIONS, TWO_SESSION_SCORES);
    const byId = new Map(rows.map((row) => [row.id, row]));

    const a = byId.get('a');
    expect(a.status).toBe('final');
    expect(a.session1Score).toBeCloseTo(80, 5);
    expect(a.session1Summary.maxWeight).toBe(60);
    expect(a.session1Summary.weighted).toBeCloseTo(48, 5);
    expect(a.finalScore).toBeCloseTo(89.55, 5);
    expect(a.finalSummary.score).toBeCloseTo(89.55, 5);
    expect(a.rank).toBe(1);

    const b = byId.get('b');
    expect(b.status).toBe('session1');
    expect(b.session1Score).toBeCloseTo(5050 / 60, 5);
    expect(b.session1Summary.maxWeight).toBe(60);
    expect(b.session1Summary.weighted).toBeCloseTo(50.5, 5);
    expect(b.finalScore).toBeNull();
    expect(b.finalSummary).toBeNull();
    expect(b.summary).toBeNull();
    expect(b.rank).toBeNull();

    const c = byId.get('c');
    expect(c.status).toBe('final');
    expect(c.session1).toBeNull();
    expect(c.finalScore).toBeCloseTo(78.35, 5);
    expect(c.rank).toBe(2);

    expect(byId.get('d').status).toBe('unscored');
    expect(byId.get('d').rank).toBeNull();
  });

  it('menerima peta penilaian dalam bentuk Map', () => {
    const map = new Map(Object.entries(LEGACY_SCORES));
    const rows = buildScoringRows(SUBMISSIONS, map);
    expect(rows.find((row) => row.id === 'a').summary.score).toBeCloseTo(89.55, 5);
  });

  it('aman untuk input kosong', () => {
    expect(buildScoringRows(null, null)).toEqual([]);
  });
});

describe('sortScoringRows', () => {
  const rows = buildScoringRows(SUBMISSIONS, LEGACY_SCORES);

  it('highest menampilkan papan peringkat skor final tertinggi lalu yang belum dinilai', () => {
    const sorted = sortScoringRows(rows, 'highest');
    expect(sorted.map((row) => row.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('lowest menampilkan skor final terendah lebih dulu, yang belum dinilai tetap di bawah', () => {
    const sorted = sortScoringRows(rows, 'lowest');
    expect(sorted.map((row) => row.id)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('menempatkan karya final, lalu Sesi 1 saja, lalu belum dinilai', () => {
    const mixed = buildScoringRows(SUBMISSIONS, TWO_SESSION_SCORES);
    expect(sortScoringRows(mixed, 'highest').map((row) => row.id)).toEqual(['a', 'c', 'b', 'd']);
    expect(sortScoringRows(mixed, 'lowest').map((row) => row.id)).toEqual(['c', 'a', 'b', 'd']);
  });

  it('newest mengurutkan berdasarkan tanggal unggah terbaru', () => {
    const sorted = sortScoringRows(rows, 'newest');
    expect(sorted.map((row) => row.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('name-az mengurutkan nama utama A–Z', () => {
    const sorted = sortScoringRows(rows, 'name-az');
    expect(sorted.map((row) => row.id)).toEqual(['b', 'c', 'd', 'a']);
  });

  it('tidak mengubah array masukan', () => {
    const copy = [...rows];
    sortScoringRows(rows, 'lowest');
    expect(rows).toEqual(copy);
  });
});

describe('filterScoringRows', () => {
  const rows = buildScoringRows(SUBMISSIONS, LEGACY_SCORES);

  it('menyaring berdasarkan status (termasuk alias legacy "scored")', () => {
    expect(filterScoringRows(rows, { status: 'final' }).map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(filterScoringRows(rows, { status: 'scored' }).map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(filterScoringRows(rows, { status: 'unscored' }).map((row) => row.id)).toEqual(['d']);
    expect(filterScoringRows(rows, { status: 'session1' })).toEqual([]);
    expect(filterScoringRows(rows, { status: 'all' })).toHaveLength(4);
  });

  it('menyaring status Sesi 1 & mencari catatan kedua sesi', () => {
    const mixed = buildScoringRows(SUBMISSIONS, TWO_SESSION_SCORES);
    expect(filterScoringRows(mixed, { status: 'session1' }).map((row) => row.id)).toEqual(['b']);
    expect(filterScoringRows(mixed, { status: 'final' }).map((row) => row.id)).toEqual(['a', 'c']);
    expect(filterScoringRows(mixed, { query: 'kurasi rapi' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(mixed, { query: 'final mantap' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(mixed, { query: 'lolos kurasi' }).map((row) => row.id)).toEqual(['b']);
  });

  it('mencari nama, institusi, catatan, dan tautan tanpa membedakan huruf besar/kecil', () => {
    expect(filterScoringRows(rows, { query: 'aisyah' }).map((row) => row.id)).toEqual(['b']);
    expect(filterScoringRows(rows, { query: 'sman 1' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'mulus' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'kreasi 24' }).map((row) => row.id)).toEqual(['d']);
    expect(filterScoringRows(rows, { query: 'team-kode' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'agen-ai-live' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'UXqq0ZvbOnk' }).map((row) => row.id)).toEqual(['b']);
  });

  it('menggabungkan pencarian dan status', () => {
    expect(filterScoringRows(rows, { query: 'tim', status: 'final' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'tim', status: 'scored' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'tim', status: 'unscored' }).map((row) => row.id)).toEqual(['d']);
    expect(filterScoringRows(rows, { query: 'tidak ada' })).toEqual([]);
  });
});

describe('getScoringStatusCounts & computeScoringStats', () => {
  const rows = buildScoringRows(SUBMISSIONS, LEGACY_SCORES);

  it('menghitung jumlah per status (termasuk Didiskualifikasi)', () => {
    expect(getScoringStatusCounts(rows)).toEqual({
      all: 4,
      unscored: 1,
      session1: 0,
      final: 3,
      disqualified: 0,
    });
    expect(getScoringStatusCounts(null)).toEqual({
      all: 0,
      unscored: 0,
      session1: 0,
      final: 0,
      disqualified: 0,
    });
  });

  it('menghitung statistik dari skor Final Sesi 2', () => {
    const stats = computeScoringStats(SUBMISSIONS, LEGACY_SCORES);
    expect(stats.totalWorks).toBe(4);
    expect(stats.finalCount).toBe(3);
    expect(stats.scoredCount).toBe(3);
    expect(stats.unscoredCount).toBe(1);
    expect(stats.session1DoneCount).toBe(0);
    expect(stats.session1OnlyCount).toBe(0);
    expect(stats.session1Count).toBe(0);
    expect(stats.session1Average).toBeNull();
    expect(stats.overallAverage).toBeCloseTo((89.55 + 84.8 + 78.35) / 3, 5);
    expect(stats.completionRate).toBe(75);
  });

  it('menghitung statistik 2 sesi: Sesi 1 selesai, Sesi 1 saja, dan Final', () => {
    const stats = computeScoringStats(SUBMISSIONS, TWO_SESSION_SCORES);
    expect(stats).toMatchObject({
      totalWorks: 4,
      unscoredCount: 1,
      session1DoneCount: 2,
      session1Count: 1,
      session1OnlyCount: 1,
      finalCount: 2,
      scoredCount: 2,
      completionRate: 50,
    });
    expect(stats.session1Average).toBeCloseTo((80 + 5050 / 60) / 2, 5);
    expect(stats.overallAverage).toBeCloseTo((89.55 + 78.35) / 2, 5);
  });

  it('mengembalikan rata-rata null bila belum ada yang dinilai', () => {
    const stats = computeScoringStats(SUBMISSIONS, {});
    expect(stats).toMatchObject({
      totalWorks: 4,
      finalCount: 0,
      scoredCount: 0,
      unscoredCount: 4,
      session1DoneCount: 0,
      session1OnlyCount: 0,
      session1Average: null,
      overallAverage: null,
      completionRate: 0,
    });
    expect(computeScoringStats([], {})).toMatchObject({
      totalWorks: 0,
      overallAverage: null,
      session1Average: null,
      completionRate: 0,
    });
  });
});

describe('status diskualifikasi (DIS) pada daftar penilaian', () => {
  const DIS_SUBMISSIONS = [
    {
      id: 'a',
      members: ['Tim Alpha'],
      institution: 'SMAN 1 Cilegon',
      createdAt: '2026-12-19T10:00:00+07:00',
    },
    {
      id: 'b',
      members: ['Tim Beta'],
      institution: 'SMAN 2 Serang',
      createdAt: '2026-12-19T11:00:00+07:00',
      isDisqualified: true,
      disqualifiedReason: 'Pelanggaran periode pengerjaan 17-23 Desember 2026.',
    },
  ];
  const DIS_SCORES = {
    // Tim Beta punya skor final tertinggi, tetapi DIS → tidak boleh berperingkat.
    a: makeScore('a', [80, 80, 80, 80, 80]),
    b: makeScore('b', [95, 95, 95, 95, 95]),
  };

  it('menandai peserta DIS dan mengeluarkannya dari papan peringkat', () => {
    const rows = buildScoringRows(DIS_SUBMISSIONS, DIS_SCORES);
    const byId = new Map(rows.map((row) => [row.id, row]));
    expect(byId.get('b').isDisqualified).toBe(true);
    expect(byId.get('b').disqualifiedReason).toBe('Pelanggaran periode pengerjaan 17-23 Desember 2026.');
    expect(byId.get('b').rank).toBeNull();
    expect(byId.get('a').isDisqualified).toBe(false);
    expect(byId.get('a').rank).toBe(1);
  });

  it('menyaring & menghitung peserta DIS secara terpisah', () => {
    const rows = buildScoringRows(DIS_SUBMISSIONS, DIS_SCORES);
    expect(filterScoringRows(rows, { status: 'disqualified' }).map((r) => r.id)).toEqual(['b']);
    expect(filterScoringRows(rows, { status: 'final' }).map((r) => r.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { status: 'all' })).toHaveLength(2);
    expect(getScoringStatusCounts(rows)).toEqual({
      all: 2,
      unscored: 0,
      session1: 0,
      final: 1,
      disqualified: 1,
    });
  });
});
