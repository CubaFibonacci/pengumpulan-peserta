import { describe, expect, it } from 'vitest';
import { filterSubmissions, getSourceCounts, sortSubmissions } from './submissionFilters';

const ITEMS = [
  {
    id: 'p1',
    members: ['Tim Nusantara', 'Raka Pratama'],
    institution: 'SMAN 1 Cilegon',
    youtubeId: 'WhWc3b3KhnY',
    youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
    createdAt: '2026-12-20T10:00:00+07:00',
  },
  {
    id: 'p2',
    members: ['Aisyah Nur'],
    institution: 'MAN 2 Serang',
    youtubeId: 'UXqq0ZvbOnk',
    youtubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
    createdAt: '2026-12-18T10:00:00+07:00',
  },
  {
    id: 'd1',
    members: ['Dewi Lestari'],
    institution: 'SMAN 1 Cilegon',
    youtubeId: 'LXb3EKWsInQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    createdAt: '2026-12-19T10:00:00+07:00',
    isDemo: true,
  },
  {
    id: 'd2',
    members: ['Fikri Ramadhan'],
    institution: 'MAN 2 Serang',
    youtubeId: 'R6MlUcmOul8',
    youtubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    createdAt: '2026-12-17T10:00:00+07:00',
    isDemo: true,
    isHidden: true,
  },
];

describe('getSourceCounts', () => {
  it('menghitung karya tampil per sumber dan yang disembunyikan', () => {
    expect(getSourceCounts(ITEMS)).toEqual({ all: 3, participants: 2, demo: 1, hidden: 1 });
    expect(getSourceCounts(null)).toEqual({ all: 0, participants: 0, demo: 0, hidden: 0 });
  });
});

describe('filterSubmissions', () => {
  it('default menampilkan semua karya yang tidak disembunyikan', () => {
    expect(filterSubmissions(ITEMS).map((item) => item.id)).toEqual(['p1', 'p2', 'd1']);
  });

  it('memfilter berdasarkan tab sumber', () => {
    expect(filterSubmissions(ITEMS, { source: 'participants' }).map((item) => item.id)).toEqual([
      'p1',
      'p2',
    ]);
    expect(filterSubmissions(ITEMS, { source: 'demo' }).map((item) => item.id)).toEqual(['d1']);
    expect(filterSubmissions(ITEMS, { source: 'hidden' }).map((item) => item.id)).toEqual(['d2']);
  });

  it('mencari pada nama, institusi, dan ID video tanpa peka huruf besar/kecil', () => {
    expect(filterSubmissions(ITEMS, { query: 'raka' }).map((item) => item.id)).toEqual(['p1']);
    expect(filterSubmissions(ITEMS, { query: 'man 2' }).map((item) => item.id)).toEqual(['p2']);
    expect(filterSubmissions(ITEMS, { query: 'lxB3EK' }).map((item) => item.id)).toEqual(['d1']);
  });

  it('mencari di dalam tab tersembunyi', () => {
    expect(filterSubmissions(ITEMS, { source: 'hidden', query: 'fikri' })).toHaveLength(1);
    expect(filterSubmissions(ITEMS, { source: 'demo', query: 'fikri' })).toHaveLength(0);
  });

  it('mengembalikan daftar kosong bila tidak ada yang cocok', () => {
    expect(filterSubmissions(ITEMS, { query: 'tidak-ada' })).toEqual([]);
  });
});

describe('sortSubmissions', () => {
  it('mengurutkan terbaru dan terlama', () => {
    expect(sortSubmissions(ITEMS, 'newest').map((item) => item.id)).toEqual([
      'p1',
      'd1',
      'p2',
      'd2',
    ]);
    expect(sortSubmissions(ITEMS, 'oldest').map((item) => item.id)).toEqual([
      'd2',
      'p2',
      'd1',
      'p1',
    ]);
  });

  it('mengurutkan berdasarkan nama utama A–Z dan Z–A', () => {
    expect(sortSubmissions(ITEMS, 'name-az').map((item) => item.members[0])).toEqual([
      'Aisyah Nur',
      'Dewi Lestari',
      'Fikri Ramadhan',
      'Tim Nusantara',
    ]);
    expect(sortSubmissions(ITEMS, 'name-desc').map((item) => item.members[0])).toEqual([
      'Tim Nusantara',
      'Fikri Ramadhan',
      'Dewi Lestari',
      'Aisyah Nur',
    ]);
  });

  it('mengurutkan berdasarkan institusi A–Z', () => {
    expect(sortSubmissions(ITEMS, 'institution-az').map((item) => item.institution)).toEqual([
      'MAN 2 Serang',
      'MAN 2 Serang',
      'SMAN 1 Cilegon',
      'SMAN 1 Cilegon',
    ]);
  });

  it('tidak mengubah array asli', () => {
    const original = [...ITEMS];
    sortSubmissions(ITEMS, 'oldest');
    expect(ITEMS).toEqual(original);
  });
});
