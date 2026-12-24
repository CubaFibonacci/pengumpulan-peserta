import { normalizeSearchText } from '../utils/format';
import { toCsv } from '../utils/csv';
import { getScoreStatusLabel } from '../utils/scoring';

/**
 * ============================================================================
 *  LEADERBOARD & REKAP HASIL PESERTA — UTILITAS TAMPILAN
 * ============================================================================
 *  Fungsi murni (tanpa React) untuk memproses data leaderboard yang berasal
 *  dari endpoint admin `GET /api/admin/leaderboard`. Peringkat & tie-breaker
 *  deterministik dihitung di server (`server/utils/leaderboard.js`); modul ini
 *  hanya menyaring, menghitung jumlah status, mengambil Top N, dan menyiapkan
 *  berkas ekspor CSV/JSON untuk seluruh peserta.
 * ============================================================================
 */

/** Mode peringkat: Final (Sesi 2) sebagai peringkat akhir, atau Sesi 1 (Kurasi). */
export const LEADERBOARD_MODE_TABS = [
  { value: 'final', label: 'Final (Sesi 2)' },
  { value: 'session1', label: 'Sesi 1 (Kurasi)' },
];

/** Filter status penilaian peserta pada rekap leaderboard. */
export const LEADERBOARD_STATUS_TABS = [
  { value: 'all', label: 'Semua' },
  { value: 'final', label: 'Final Selesai' },
  { value: 'session1', label: 'Sesi 1 Selesai' },
  { value: 'unscored', label: 'Belum Dinilai' },
  { value: 'disqualified', label: 'Didiskualifikasi' },
];

/**
 * Jumlah peserta per status penilaian untuk tab filter.
 *
 * @param {Array<object>} entries
 * @returns {{ all: number, final: number, session1: number, unscored: number, disqualified: number }}
 */
export function getLeaderboardStatusCounts(entries) {
  const list = Array.isArray(entries) ? entries : [];
  let final = 0;
  let session1 = 0;
  let unscored = 0;
  let disqualified = 0;

  for (const entry of list) {
    if (entry?.isDisqualified) {
      disqualified += 1;
      continue;
    }
    if (entry?.status === 'final') final += 1;
    else if (entry?.status === 'session1') session1 += 1;
    else unscored += 1;
  }

  return { all: list.length, final, session1, unscored, disqualified };
}

/**
 * Menyaring entri leaderboard berdasarkan kata kunci (nama, institusi, catatan
 * kedua sesi) dan status penilaian (`all` | `final` | `session1` | `unscored`).
 * Menerima alias legacy `'scored'` untuk status `'final'`.
 *
 * @param {Array<object>} entries
 * @param {{ query?: string, status?: string }} [filters]
 * @returns {Array<object>}
 */
export function filterLeaderboardEntries(entries, filters = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const { query = '', status = 'all' } = filters ?? {};
  const normalizedQuery = normalizeSearchText(query);
  const effectiveStatus = status === 'scored' ? 'final' : status;

  return list.filter((entry) => {
    if (!entry) return false;
    if (effectiveStatus === 'disqualified') {
      if (!entry.isDisqualified) return false;
    } else {
      // Peserta DIS hanya tampil di tab "Semua" & "Didiskualifikasi".
      if (effectiveStatus !== 'all' && entry.isDisqualified) return false;
      if (effectiveStatus !== 'all' && entry.status !== effectiveStatus) return false;
    }
    if (!normalizedQuery) return true;

    const haystack = [
      ...(entry.members ?? []),
      entry.leadName ?? '',
      entry.institution ?? '',
      entry.session1?.note ?? '',
      entry.session2?.note ?? '',
      entry.disqualifiedReason ?? '',
    ].join(' ');

    return normalizeSearchText(haystack).includes(normalizedQuery);
  });
}

/**
 * Mengambil Top N peserta berperingkat (rank 1..N) tanpa mengubah urutan asli.
 *
 * @param {Array<object>} entries
 * @param {number} [count]
 * @returns {Array<object>}
 */
export function getTopEntries(entries, count = 5) {
  const list = Array.isArray(entries) ? entries : [];
  return list
    .filter(
      (entry) =>
        entry && !entry.isDisqualified && typeof entry.rank === 'number' && entry.rank >= 1,
    )
    .slice()
    .sort((a, b) => a.rank - b.rank)
    .slice(0, Math.max(0, count));
}

/**
 * True bila seluruh peserta sudah memiliki skor final Sesi 2 (penilaian selesai),
 * dipakai untuk menandai panel leaderboard sebagai "aktif/menonjol".
 *
 * @param {{ total?: number, finalCount?: number } | null | undefined} summary
 * @returns {boolean}
 */
export function isLeaderboardComplete(summary) {
  if (!summary) return false;
  const total = Number(summary.total);
  const finalCount = Number(summary.finalCount);
  return total > 0 && finalCount >= total;
}

/** Kolom ekspor CSV rekap hasil seluruh peserta (urutan konsisten). */
export const LEADERBOARD_CSV_HEADERS = [
  'Peringkat',
  'Nama Tim / Peserta',
  'Anggota',
  'Asal Sekolah / Instansi',
  'Skor Sesi 1 (Kurasi)',
  'Skor Final (Sesi 2)',
  'Status Penilaian',
  'Demonstrasi Live (Final)',
  'Waktu Submit (ISO)',
  'ID Karya',
  'Status Peserta',
  'Alasan Diskualifikasi',
];

function formatScoreCell(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(2) : '';
}

/**
 * Mengubah entri leaderboard menjadi baris CSV (array per kolom).
 * @param {Array<object>} entries
 * @returns {Array<Array<unknown>>}
 */
export function leaderboardEntriesToRows(entries) {
  return (Array.isArray(entries) ? entries : []).map((entry) => {
    const members = entry.members ?? [];
    return [
      entry.rank ?? '',
      entry.leadName || members[0] || '',
      members.join('; '),
      entry.institution ?? '',
      formatScoreCell(entry.session1Score),
      formatScoreCell(entry.finalScore),
      getScoreStatusLabel(entry.status),
      entry.liveDemoFinal ?? '',
      entry.createdAt ?? '',
      entry.submissionId ?? '',
      entry.isDisqualified ? 'DIDISKUALIFIKASI (DIS)' : 'Aktif',
      entry.isDisqualified ? entry.disqualifiedReason ?? '' : '',
    ];
  });
}

/**
 * Menyusun CSV (dengan BOM UTF-8) rekap hasil seluruh peserta.
 * @param {Array<object>} entries
 * @returns {string}
 */
export function leaderboardToCsv(entries) {
  return `\uFEFF${toCsv(LEADERBOARD_CSV_HEADERS, leaderboardEntriesToRows(entries))}`;
}

/**
 * Menyusun payload JSON rekap hasil seluruh peserta (memuat skor kedua sesi,
 * peringkat, dan status — tanpa token atau rahasia apa pun).
 *
 * @param {Array<object>} entries
 * @param {{ mode?: string, summary?: object | null, generatedAt?: string | null }} [options]
 * @returns {object}
 */
export function buildLeaderboardExport(
  entries,
  { mode = 'final', summary = null, generatedAt = null } = {},
) {
  const list = (Array.isArray(entries) ? entries : []).map((entry) => ({
    rank: entry.rank ?? null,
    submissionId: entry.submissionId ?? '',
    members: entry.members ?? [],
    leadName: entry.leadName || entry.members?.[0] || '',
    institution: entry.institution ?? '',
    status: entry.status ?? 'unscored',
    statusLabel: getScoreStatusLabel(entry.status),
    isDisqualified: entry.isDisqualified === true,
    disqualifiedReason: entry.isDisqualified ? entry.disqualifiedReason ?? null : null,
    session1Score: entry.session1Score ?? null,
    finalScore: entry.finalScore ?? null,
    liveDemoFinal: entry.liveDemoFinal ?? null,
    createdAt: entry.createdAt ?? '',
  }));

  return {
    meta: {
      app: 'PADECO 2026',
      category: 'leaderboard',
      rankingMode: mode === 'session1' ? 'session1' : 'final',
      generatedAt: generatedAt ?? new Date().toISOString(),
      totalParticipants: list.length,
      rankedCount: list.filter((row) => row.rank !== null).length,
    },
    summary: summary ?? null,
    entries: list,
  };
}

