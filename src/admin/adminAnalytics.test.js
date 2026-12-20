import { describe, expect, it } from 'vitest';
import {
  buildDailySeries,
  buildInstitutionRanking,
  computeAdminStats,
  formatLongDateWib,
  getGreetingId,
  getWibDateKey,
} from './adminAnalytics';

const SAMPLE = [
  {
    id: 'a',
    members: ['Raka', 'Salsa'],
    institution: 'SMAN 1 Cilegon',
    createdAt: '2026-12-20T09:00:00+07:00',
  },
  {
    id: 'b',
    members: ['Dewi'],
    institution: 'sman 1 cilegon',
    createdAt: '2026-12-20T01:00:00+07:00',
  },
  {
    id: 'c',
    members: ['Fikri'],
    institution: 'MAN 2 Serang',
    createdAt: '2026-12-19T10:00:00+07:00',
  },
  {
    id: 'd',
    members: ['Aisyah'],
    institution: '  MAN 2   Serang ',
    createdAt: '2026-12-17T10:00:00+07:00',
  },
  {
    id: 'demo-1',
    members: ['Tim Contoh'],
    institution: 'SMKN 1 Cilegon',
    createdAt: '2026-12-19T19:00:00+07:00',
    isDemo: true,
  },
  {
    id: 'demo-2',
    members: ['Tim Tersembunyi'],
    institution: 'SMK Tersembunyi',
    createdAt: '2026-12-20T08:00:00+07:00',
    isDemo: true,
    isHidden: true,
  },
];

describe('getWibDateKey', () => {
  it('mengonversi waktu ke tanggal kalender WIB', () => {
    expect(getWibDateKey('2026-12-19T18:30:00Z')).toBe('2026-12-20');
    expect(getWibDateKey('2026-12-20T09:00:00+07:00')).toBe('2026-12-20');
    expect(getWibDateKey('tidak-valid')).toBe('');
  });
});

describe('getGreetingId', () => {
  it('memberi sapaan sesuai jam WIB', () => {
    expect(getGreetingId(new Date('2026-12-20T02:00:00Z'))).toBe('Selamat pagi'); // 09.00 WIB
    expect(getGreetingId(new Date('2026-12-20T06:00:00Z'))).toBe('Selamat siang'); // 13.00 WIB
    expect(getGreetingId(new Date('2026-12-20T10:00:00Z'))).toBe('Selamat sore'); // 17.00 WIB
    expect(getGreetingId(new Date('2026-12-20T15:00:00Z'))).toBe('Selamat malam'); // 22.00 WIB
  });
});

describe('formatLongDateWib', () => {
  it('memformat tanggal panjang bahasa Indonesia menurut WIB', () => {
    expect(formatLongDateWib(new Date('2026-12-20T03:00:00Z'))).toBe('Minggu, 20 Desember 2026');
    // 20 Des 2026 18:00 UTC = 21 Des 2026 01:00 WIB
    expect(formatLongDateWib(new Date('2026-12-20T18:00:00Z'))).toBe('Senin, 21 Desember 2026');
  });
});

describe('computeAdminStats', () => {
  it('mengabaikan karya contoh yang disembunyikan', () => {
    const stats = computeAdminStats(SAMPLE);
    expect(stats.totalWorks).toBe(5);
    expect(stats.participantWorks).toBe(4);
    expect(stats.demoActive).toBe(1);
    expect(stats.hiddenDemos).toBe(1);
    expect(stats.totalNames).toBe(2 + 1 + 1 + 1 + 1);
    expect(stats.averageNames).toBeCloseTo(6 / 5);
    // sman 1 cilegon (x2), man 2 serang (x2), smkn 1 cilegon (x1)
    expect(stats.totalInstitutions).toBe(3);
  });

  it('aman untuk input kosong', () => {
    const stats = computeAdminStats(null);
    expect(stats.totalWorks).toBe(0);
    expect(stats.averageNames).toBe(0);
    expect(stats.totalInstitutions).toBe(0);
  });
});

describe('buildDailySeries', () => {
  const NOW = new Date('2026-12-20T12:00:00+07:00');

  it('menyusun 7 hari terakhir termasuk hari ini (WIB)', () => {
    const series = buildDailySeries(computeAdminStats(SAMPLE).visible, NOW, 7);
    expect(series.days).toHaveLength(7);
    expect(series.days[0].key).toBe('2026-12-14');
    expect(series.days[6].key).toBe('2026-12-20');
    expect(series.days[6].isToday).toBe(true);
    expect(series.days.map((day) => day.count)).toEqual([0, 0, 0, 1, 0, 2, 2]);
    expect(series.max).toBe(2);
    expect(series.total).toBe(5);
    expect(series.average).toBeCloseTo(5 / 7);
    expect(series.rangeLabel).toBe('14–20 Des 2026');
  });

  it('menghitung batas hari menurut WIB, bukan UTC', () => {
    // 20 Des 16:30 UTC = 20 Des 23:30 WIB (hari ini)
    // 20 Des 17:30 UTC = 21 Des 00:30 WIB (besok, di luar jendela hari ini)
    const items = [
      { createdAt: '2026-12-20T16:30:00Z' },
      { createdAt: '2026-12-20T17:30:00Z' },
    ];
    const series = buildDailySeries(items, NOW, 7);
    expect(series.days[6].count).toBe(1);
    expect(series.days[5].count).toBe(0);
    expect(series.total).toBe(1);
  });

  it('menyertakan hari dengan nol karya', () => {
    const series = buildDailySeries([], NOW, 7);
    expect(series.max).toBe(0);
    expect(series.total).toBe(0);
    expect(series.days.every((day) => day.count === 0)).toBe(true);
  });
});

describe('buildInstitutionRanking', () => {
  it('menggabungkan institusi tanpa membedakan huruf & spasi', () => {
    const ranking = buildInstitutionRanking(SAMPLE, 5);
    expect(ranking.items).toEqual([
      { name: 'MAN 2 Serang', count: 2, share: 40 },
      { name: 'SMAN 1 Cilegon', count: 2, share: 40 },
      { name: 'SMKN 1 Cilegon', count: 1, share: 20 },
    ]);
    expect(ranking.totalInstitutions).toBe(3);
    expect(ranking.othersCount).toBe(0);
  });

  it('membatasi jumlah item dan melaporkan sisanya', () => {
    const ranking = buildInstitutionRanking(SAMPLE, 2);
    expect(ranking.items).toHaveLength(2);
    expect(ranking.othersCount).toBe(1);
  });

  it('mengabaikan karya yang disembunyikan', () => {
    const ranking = buildInstitutionRanking(SAMPLE, 10);
    expect(ranking.items.some((item) => item.name.includes('Tersembunyi'))).toBe(false);
  });

  it('aman untuk daftar kosong', () => {
    expect(buildInstitutionRanking([], 5)).toEqual({
      items: [],
      totalInstitutions: 0,
      othersCount: 0,
    });
  });
});
