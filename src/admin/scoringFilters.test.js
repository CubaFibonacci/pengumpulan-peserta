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

function makeScore(id, values, note = '') {
  const [liveDemo, technical, functionality, presentation, uiux] = values;
  return {
    submissionId: id,
    scores: { liveDemo, technical, functionality, presentation, uiux },
    note,
    updatedAt: '2026-12-20T09:00:00+07:00',
  };
}

const SCORES = {
  a: makeScore('a', [92, 88, 90, 87, 89], 'Demo agen AI sangat mulus'), // 446 / 89.2
  b: makeScore('b', [85, 82, 88, 84, 86], 'Fitur lengkap'), // 425 / 85.0
  c: makeScore('c', [78, 75, 80, 82, 79]), // 394 / 78.8
};

describe('buildScoringRows', () => {
  it('menghitung ringkasan & peringkat untuk karya yang sudah dinilai', () => {
    const rows = buildScoringRows(SUBMISSIONS, SCORES);
    const byId = new Map(rows.map((row) => [row.id, row]));

    expect(rows).toHaveLength(4);
    expect(byId.get('a').summary).toEqual({ total: 446, average: 89.2 });
    expect(byId.get('a').rank).toBe(1);
    expect(byId.get('b').rank).toBe(2);
    expect(byId.get('c').rank).toBe(3);
    expect(byId.get('d').summary).toBeNull();
    expect(byId.get('d').score).toBeNull();
    expect(byId.get('d').rank).toBeNull();
    expect(byId.get('d').status).toBe('unscored');
  });

  it('menerima peta penilaian dalam bentuk Map', () => {
    const map = new Map(Object.entries(SCORES));
    const rows = buildScoringRows(SUBMISSIONS, map);
    expect(rows.find((row) => row.id === 'a').summary.average).toBe(89.2);
  });

  it('aman untuk input kosong', () => {
    expect(buildScoringRows(null, null)).toEqual([]);
  });
});

describe('sortScoringRows', () => {
  const rows = buildScoringRows(SUBMISSIONS, SCORES);

  it('highest menampilkan papan peringkat skor tertinggi lalu yang belum dinilai', () => {
    const sorted = sortScoringRows(rows, 'highest');
    expect(sorted.map((row) => row.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('lowest menampilkan skor terendah lebih dulu, yang belum dinilai tetap di bawah', () => {
    const sorted = sortScoringRows(rows, 'lowest');
    expect(sorted.map((row) => row.id)).toEqual(['c', 'b', 'a', 'd']);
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
  const rows = buildScoringRows(SUBMISSIONS, SCORES);

  it('menyaring berdasarkan status', () => {
    expect(filterScoringRows(rows, { status: 'scored' }).map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(filterScoringRows(rows, { status: 'unscored' }).map((row) => row.id)).toEqual(['d']);
    expect(filterScoringRows(rows, { status: 'all' })).toHaveLength(4);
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
    expect(filterScoringRows(rows, { query: 'tim', status: 'scored' }).map((row) => row.id)).toEqual(['a']);
    expect(filterScoringRows(rows, { query: 'tim', status: 'unscored' }).map((row) => row.id)).toEqual(['d']);
    expect(filterScoringRows(rows, { query: 'tidak ada' })).toEqual([]);
  });
});

describe('getScoringStatusCounts & computeScoringStats', () => {
  const rows = buildScoringRows(SUBMISSIONS, SCORES);

  it('menghitung jumlah per status', () => {
    expect(getScoringStatusCounts(rows)).toEqual({ all: 4, scored: 3, unscored: 1 });
    expect(getScoringStatusCounts(null)).toEqual({ all: 0, scored: 0, unscored: 0 });
  });

  it('menghitung statistik penilaian dari seluruh karya', () => {
    const stats = computeScoringStats(SUBMISSIONS, SCORES);
    expect(stats.totalWorks).toBe(4);
    expect(stats.scoredCount).toBe(3);
    expect(stats.unscoredCount).toBe(1);
    expect(stats.overallAverage).toBeCloseTo((89.2 + 85 + 78.8) / 3, 5);
    expect(stats.completionRate).toBe(75);
  });

  it('mengembalikan rata-rata null bila belum ada yang dinilai', () => {
    const stats = computeScoringStats(SUBMISSIONS, {});
    expect(stats).toMatchObject({
      totalWorks: 4,
      scoredCount: 0,
      unscoredCount: 4,
      overallAverage: null,
      completionRate: 0,
    });
    expect(computeScoringStats([], {})).toMatchObject({ totalWorks: 0, overallAverage: null, completionRate: 0 });
  });
});
