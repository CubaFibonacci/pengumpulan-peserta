import { describe, expect, it } from 'vitest';
import {
  filterSubmissions,
  getSubmissionStatusCounts,
  isDisqualifiedSubmission,
  sortSubmissions,
  SUBMISSION_STATUS_TABS,
} from './submissionFilters';

const ITEMS = [
  {
    id: 'p1',
    members: ['Tim Nusantara', 'Raka Pratama'],
    institution: 'SMAN 1 Cilegon',
    youtubeId: 'WhWc3b3KhnY',
    youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
    githubUrl: 'https://github.com/tim-nusantara/padeco',
    deploymentUrl: 'https://nusantara.vercel.app',
    createdAt: '2026-12-20T10:00:00+07:00',
  },
  {
    id: 'p2',
    members: ['Aisyah Nur'],
    institution: 'MAN 2 Serang',
    youtubeId: 'UXqq0ZvbOnk',
    youtubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
    githubUrl: 'https://github.com/aisyah/nur',
    deploymentUrl: 'https://aisyah-nur.vercel.app',
    createdAt: '2026-12-18T10:00:00+07:00',
  },
  {
    id: 'p3',
    members: ['Dewi Lestari'],
    institution: 'SMAN 1 Cilegon',
    youtubeId: 'LXb3EKWsInQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    githubUrl: 'https://github.com/dewi/lestari',
    deploymentUrl: null,
    createdAt: '2026-12-19T10:00:00+07:00',
  },
  {
    id: 'p4',
    members: ['Fikri Ramadhan'],
    institution: 'MAN 2 Serang',
    youtubeId: 'R6MlUcmOul8',
    youtubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    githubUrl: null,
    deploymentUrl: 'https://fikri-ramadhan.app',
    createdAt: '2026-12-17T10:00:00+07:00',
  },
];

describe('filterSubmissions', () => {
  it('default menampilkan semua karya', () => {
    expect(filterSubmissions(ITEMS).map((item) => item.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(filterSubmissions(null)).toEqual([]);
  });

  it('mencari pada nama, institusi, dan ID video tanpa peka huruf besar/kecil', () => {
    expect(filterSubmissions(ITEMS, { query: 'raka' }).map((item) => item.id)).toEqual(['p1']);
    expect(filterSubmissions(ITEMS, { query: 'man 2' }).map((item) => item.id)).toEqual(['p2', 'p4']);
    expect(filterSubmissions(ITEMS, { query: 'lxB3EK' }).map((item) => item.id)).toEqual(['p3']);
  });

  it('mencari pada tautan repository GitHub dan deployment', () => {
    expect(filterSubmissions(ITEMS, { query: 'github.com/dewi' }).map((item) => item.id)).toEqual([
      'p3',
    ]);
    expect(filterSubmissions(ITEMS, { query: 'fikri-ramadhan.app' }).map((item) => item.id)).toEqual(
      ['p4'],
    );
    expect(filterSubmissions(ITEMS, { query: 'youtube.com/watch?v=UXqq0ZvbOnk' })).toHaveLength(1);
  });

  it('mengabaikan query kosong atau spasi saja', () => {
    expect(filterSubmissions(ITEMS, { query: '   ' }).map((item) => item.id)).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
    ]);
  });

  it('mengembalikan daftar kosong bila tidak ada yang cocok', () => {
    expect(filterSubmissions(ITEMS, { query: 'tidak-ada' })).toEqual([]);
  });
});

describe('sortSubmissions', () => {
  it('mengurutkan terbaru dan terlama', () => {
    expect(sortSubmissions(ITEMS, 'newest').map((item) => item.id)).toEqual([
      'p1',
      'p3',
      'p2',
      'p4',
    ]);
    expect(sortSubmissions(ITEMS, 'oldest').map((item) => item.id)).toEqual([
      'p4',
      'p2',
      'p3',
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

describe('status peserta (DIS)', () => {
  const STATUS_ITEMS = [
    { id: 's1', members: ['Tim Aktif'], institution: 'SMAN 1 Cilegon' },
    {
      id: 's2',
      members: ['Tim Diskualifikasi'],
      institution: 'SMAN 2 Serang',
      isDisqualified: true,
      disqualifiedReason: 'Pelanggaran periode pengerjaan 17-23 Desember 2026.',
    },
    { id: 's3', members: ['Tim Lain'], institution: 'MAN 1 Serang', isDisqualified: false },
  ];

  it('menyediakan tab filter Semua, Aktif, Didiskualifikasi', () => {
    expect(SUBMISSION_STATUS_TABS.map((tab) => tab.value)).toEqual([
      'all',
      'active',
      'disqualified',
    ]);
  });

  it('isDisqualifiedSubmission hanya true untuk flag isDisqualified === true', () => {
    expect(isDisqualifiedSubmission({ isDisqualified: true })).toBe(true);
    expect(isDisqualifiedSubmission({ isDisqualified: false })).toBe(false);
    expect(isDisqualifiedSubmission({})).toBe(false);
  });

  it('menyaring daftar berdasarkan status peserta', () => {
    expect(filterSubmissions(STATUS_ITEMS, { status: 'all' }).map((i) => i.id)).toEqual([
      's1',
      's2',
      's3',
    ]);
    expect(filterSubmissions(STATUS_ITEMS, { status: 'active' }).map((i) => i.id)).toEqual([
      's1',
      's3',
    ]);
    expect(filterSubmissions(STATUS_ITEMS, { status: 'disqualified' }).map((i) => i.id)).toEqual([
      's2',
    ]);
  });

  it('menghitung jumlah per status peserta', () => {
    expect(getSubmissionStatusCounts(STATUS_ITEMS)).toEqual({
      all: 3,
      active: 2,
      disqualified: 1,
    });
    expect(getSubmissionStatusCounts(null)).toEqual({ all: 0, active: 0, disqualified: 0 });
  });

  it('mencari berdasarkan alasan diskualifikasi dan menggabungkan dengan status', () => {
    expect(filterSubmissions(STATUS_ITEMS, { query: '17-23' }).map((i) => i.id)).toEqual(['s2']);
    expect(
      filterSubmissions(STATUS_ITEMS, { query: 'serang', status: 'disqualified' }).map((i) => i.id),
    ).toEqual(['s2']);
  });
});
