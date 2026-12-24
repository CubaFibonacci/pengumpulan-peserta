import { describe, expect, it } from 'vitest';
import {
  LEADERBOARD_CSV_HEADERS,
  buildLeaderboardExport,
  filterLeaderboardEntries,
  getLeaderboardStatusCounts,
  getTopEntries,
  isLeaderboardComplete,
  leaderboardEntriesToRows,
  leaderboardToCsv,
} from './leaderboardFilters';

const ENTRIES = [
  {
    submissionId: 'a',
    rank: 1,
    members: ['Tim Alpha', 'Raka Pratama'],
    leadName: 'Tim Alpha',
    institution: 'SMAN 1 Cilegon',
    status: 'final',
    session1Score: 80,
    finalScore: 89.55,
    liveDemoFinal: 92,
    createdAt: '2026-12-20T01:00:00.000Z',
    session1: { note: 'Kurasi rapi' },
    session2: { note: 'Final mantap' },
  },
  {
    submissionId: 'b',
    rank: 2,
    members: ['Aisyah Nur Fadhilah'],
    leadName: 'Aisyah Nur Fadhilah',
    institution: 'MAN 2 Serang',
    status: 'final',
    session1Score: 84,
    finalScore: 84.8,
    liveDemoFinal: 85,
    createdAt: '2026-12-20T02:00:00.000Z',
  },
  {
    submissionId: 'c',
    rank: null,
    members: ['Dewi Lestari Anjani'],
    leadName: 'Dewi Lestari Anjani',
    institution: 'Universitas Al-Khairiyah',
    status: 'session1',
    session1Score: 84.166,
    finalScore: null,
    liveDemoFinal: null,
    createdAt: '2026-12-20T03:00:00.000Z',
  },
  {
    submissionId: 'd',
    rank: null,
    members: ['Tim Kreasi 24'],
    leadName: 'Tim Kreasi 24',
    institution: 'SMK Negeri 1 Cilegon',
    status: 'unscored',
    session1Score: null,
    finalScore: null,
    liveDemoFinal: null,
    createdAt: '2026-12-20T04:00:00.000Z',
  },
];

const RANKED = Array.from({ length: 6 }, (_, index) => ({
  submissionId: `r${index + 1}`,
  rank: index + 1,
  members: [`Tim ${index + 1}`],
  leadName: `Tim ${index + 1}`,
  institution: 'Instansi Uji',
  status: 'final',
  session1Score: 80 - index,
  finalScore: 90 - index,
  createdAt: `2026-12-20T0${index + 1}:00:00.000Z`,
}));

RANKED.push({
  submissionId: 'x',
  rank: null,
  members: ['Tanpa Peringkat'],
  leadName: 'Tanpa Peringkat',
  institution: 'Instansi Uji',
  status: 'unscored',
  session1Score: null,
  finalScore: null,
});

describe('getLeaderboardStatusCounts', () => {
  it('menghitung jumlah peserta per status (termasuk Didiskualifikasi)', () => {
    expect(getLeaderboardStatusCounts(ENTRIES)).toEqual({
      all: 4,
      final: 2,
      session1: 1,
      unscored: 1,
      disqualified: 0,
    });
  });

  it('aman untuk input kosong', () => {
    expect(getLeaderboardStatusCounts(null)).toEqual({
      all: 0,
      final: 0,
      session1: 0,
      unscored: 0,
      disqualified: 0,
    });
    expect(getLeaderboardStatusCounts([])).toEqual({
      all: 0,
      final: 0,
      session1: 0,
      unscored: 0,
      disqualified: 0,
    });
  });
});

describe('filterLeaderboardEntries', () => {
  it('menyaring berdasarkan status (termasuk alias legacy "scored")', () => {
    expect(filterLeaderboardEntries(ENTRIES, { status: 'final' }).map((e) => e.submissionId)).toEqual(['a', 'b']);
    expect(filterLeaderboardEntries(ENTRIES, { status: 'scored' }).map((e) => e.submissionId)).toEqual(['a', 'b']);
    expect(filterLeaderboardEntries(ENTRIES, { status: 'session1' }).map((e) => e.submissionId)).toEqual(['c']);
    expect(filterLeaderboardEntries(ENTRIES, { status: 'unscored' }).map((e) => e.submissionId)).toEqual(['d']);
    expect(filterLeaderboardEntries(ENTRIES, { status: 'all' })).toHaveLength(4);
  });

  it('mencari nama, institusi, dan catatan kedua sesi tanpa beda huruf besar/kecil', () => {
    expect(filterLeaderboardEntries(ENTRIES, { query: 'alpha' }).map((e) => e.submissionId)).toEqual(['a']);
    expect(filterLeaderboardEntries(ENTRIES, { query: 'sman 1' }).map((e) => e.submissionId)).toEqual(['a']);
    expect(filterLeaderboardEntries(ENTRIES, { query: 'final mantap' }).map((e) => e.submissionId)).toEqual(['a']);
    expect(filterLeaderboardEntries(ENTRIES, { query: 'kurasi rapi' }).map((e) => e.submissionId)).toEqual(['a']);
    expect(filterLeaderboardEntries(ENTRIES, { query: 'kreasi 24' }).map((e) => e.submissionId)).toEqual(['d']);
    expect(filterLeaderboardEntries(ENTRIES, { query: 'tidak ada' })).toEqual([]);
  });

  it('menggabungkan pencarian dan status', () => {
    expect(filterLeaderboardEntries(ENTRIES, { query: 'tim', status: 'final' }).map((e) => e.submissionId)).toEqual(['a']);
    expect(filterLeaderboardEntries(ENTRIES, { query: 'tim', status: 'unscored' }).map((e) => e.submissionId)).toEqual(['d']);
  });
});

describe('getTopEntries', () => {
  it('mengambil Top N berperingkat tanpa menyertakan yang belum dinilai', () => {
    const top5 = getTopEntries(RANKED, 5);
    expect(top5.map((e) => e.submissionId)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
  });

  it('mengurutkan berdasarkan peringkat walau urutan masukan acak & aman saat kosong', () => {
    const shuffled = [RANKED[3], RANKED[0], RANKED[5]];
    expect(getTopEntries(shuffled, 3).map((e) => e.submissionId)).toEqual(['r1', 'r4', 'r6']);
    expect(getTopEntries(null, 5)).toEqual([]);
    expect(getTopEntries(RANKED, 0)).toEqual([]);
  });
});

describe('isLeaderboardComplete', () => {
  it('true hanya bila semua peserta sudah final', () => {
    expect(isLeaderboardComplete({ total: 3, finalCount: 3 })).toBe(true);
    expect(isLeaderboardComplete({ total: 3, finalCount: 2 })).toBe(false);
    expect(isLeaderboardComplete({ total: 0, finalCount: 0 })).toBe(false);
    expect(isLeaderboardComplete(null)).toBe(false);
  });
});

describe('ekspor CSV & JSON', () => {
  it('leaderboardToCsv menyertakan BOM UTF-8 dan header kolom', () => {
    const csv = leaderboardToCsv(ENTRIES);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.slice(1).split('\r\n')[0]).toBe(LEADERBOARD_CSV_HEADERS.join(','));
    expect(csv.slice(1).split('\r\n')).toHaveLength(ENTRIES.length + 1);
  });

  it('leaderboardEntriesToRows mengisi peringkat, skor, dan status dengan benar', () => {
    const rows = leaderboardEntriesToRows(ENTRIES);
    const [rank, lead, , inst, s1, s2, status] = rows[0];
    expect(rank).toBe(1);
    expect(lead).toBe('Tim Alpha');
    expect(inst).toBe('SMAN 1 Cilegon');
    expect(s1).toBe('80.00');
    expect(s2).toBe('89.55');
    expect(status).toBe('Final Selesai');

    // Peserta belum dinilai → sel skor kosong dengan status Belum Dinilai.
    const rowD = rows[3];
    expect(rowD[4]).toBe('');
    expect(rowD[5]).toBe('');
    expect(rowD[6]).toBe('Belum Dinilai');

    expect(leaderboardEntriesToRows(null)).toEqual([]);
  });

  it('buildLeaderboardExport memuat meta & seluruh peserta', () => {
    const payload = buildLeaderboardExport(ENTRIES, {
      mode: 'final',
      summary: { total: 4, finalCount: 2 },
      generatedAt: '2026-12-21T00:00:00.000Z',
    });

    expect(payload.meta).toMatchObject({
      app: 'PADECO 2026',
      category: 'leaderboard',
      rankingMode: 'final',
      generatedAt: '2026-12-21T00:00:00.000Z',
      totalParticipants: 4,
      rankedCount: 2,
    });
    expect(payload.summary).toEqual({ total: 4, finalCount: 2 });
    expect(payload.entries).toHaveLength(4);
    expect(payload.entries[0]).toMatchObject({
      rank: 1,
      leadName: 'Tim Alpha',
      statusLabel: 'Final Selesai',
    });
    expect(payload.entries[3]).toMatchObject({ rank: null, status: 'unscored' });
  });
});

describe('peserta didiskualifikasi (DIS) pada leaderboard', () => {
  const DIS_REASON = 'Pelanggaran periode pengerjaan 17-23 Desember 2026.';
  const ENTRIES_WITH_DIS = [
    {
      submissionId: 'a',
      rank: 1,
      members: ['Tim Alpha'],
      leadName: 'Tim Alpha',
      institution: 'SMAN 1 Cilegon',
      status: 'final',
      session1Score: 80,
      finalScore: 89,
      liveDemoFinal: 90,
      createdAt: '2026-12-20T01:00:00.000Z',
    },
    {
      submissionId: 'b',
      rank: null,
      members: ['Tim Diskualifikasi'],
      leadName: 'Tim Diskualifikasi',
      institution: 'SMAN 2 Serang',
      status: 'final',
      session1Score: 95,
      finalScore: 99,
      liveDemoFinal: 99,
      isDisqualified: true,
      disqualifiedReason: DIS_REASON,
      createdAt: '2026-12-20T02:00:00.000Z',
    },
  ];

  it('menghitung & menyaring peserta DIS secara terpisah', () => {
    expect(getLeaderboardStatusCounts(ENTRIES_WITH_DIS)).toEqual({
      all: 2,
      final: 1,
      session1: 0,
      unscored: 0,
      disqualified: 1,
    });
    expect(
      filterLeaderboardEntries(ENTRIES_WITH_DIS, { status: 'disqualified' }).map((e) => e.submissionId),
    ).toEqual(['b']);
    // Peserta DIS tidak muncul di tab status penilaian biasa.
    expect(
      filterLeaderboardEntries(ENTRIES_WITH_DIS, { status: 'final' }).map((e) => e.submissionId),
    ).toEqual(['a']);
    expect(filterLeaderboardEntries(ENTRIES_WITH_DIS, { status: 'all' })).toHaveLength(2);
    expect(
      filterLeaderboardEntries(ENTRIES_WITH_DIS, { query: '17-23' }).map((e) => e.submissionId),
    ).toEqual(['b']);
  });

  it('tidak pernah menampilkan peserta DIS di Top N (kandidat juara)', () => {
    expect(getTopEntries(ENTRIES_WITH_DIS, 5).map((e) => e.submissionId)).toEqual(['a']);
  });

  it('menyertakan kolom Status Peserta & Alasan Diskualifikasi pada ekspor CSV', () => {
    expect(LEADERBOARD_CSV_HEADERS).toContain('Status Peserta');
    expect(LEADERBOARD_CSV_HEADERS).toContain('Alasan Diskualifikasi');
    const rows = leaderboardEntriesToRows(ENTRIES_WITH_DIS);
    const lastIndex = LEADERBOARD_CSV_HEADERS.length - 1;
    expect(rows[0][lastIndex - 1]).toBe('Aktif');
    expect(rows[0][lastIndex]).toBe('');
    expect(rows[1][lastIndex - 1]).toBe('DIDISKUALIFIKASI (DIS)');
    expect(rows[1][lastIndex]).toBe(DIS_REASON);
  });

  it('menyertakan isDisqualified & disqualifiedReason pada ekspor JSON', () => {
    const payload = buildLeaderboardExport(ENTRIES_WITH_DIS, { mode: 'final' });
    const dis = payload.entries.find((entry) => entry.submissionId === 'b');
    expect(dis).toMatchObject({ isDisqualified: true, disqualifiedReason: DIS_REASON });
    const active = payload.entries.find((entry) => entry.submissionId === 'a');
    expect(active).toMatchObject({ isDisqualified: false, disqualifiedReason: null });
  });
});
