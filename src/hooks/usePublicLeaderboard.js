import { useEffect, useState } from 'react';
import { fetchPublicLeaderboard } from '../services/submissionService';

/**
 * State data untuk Leaderboard publik di halaman utama (tanpa login).
 *
 * - Memuat peringkat & rekap hasil peserta dari endpoint publik `GET /api/leaderboard`.
 *   Endpoint ini **tidak** dilindungi JWT admin; selama `leaderboard_published = 'false'`
 *   server hanya mengirim daftar kosong sehingga peringkat tidak pernah bocor.
 * - Hanya mengambil data saat `enabled` bernilai `true` (admin sudah mempublikasikan)
 *   agar halaman publik tidak memanggil endpoint yang belum perlu.
 * - Peserta berstatus **DIS** dikecualikan sepenuhnya oleh server (tidak pernah ikut peringkat).
 *
 * @param {{ enabled?: boolean, signal?: AbortSignal }} [options]
 * @returns {{ entries: Array<object>, leaderboardPublished: boolean, isLoading: boolean, loadError: string | null }}
 */
export function usePublicLeaderboard({ enabled = false } = {}) {
  const [entries, setEntries] = useState([]);
  const [leaderboardPublished, setLeaderboardPublished] = useState(false);
  const [loadError, setLoadError] = useState(null);
  // Penanda apakah pengambilan data untuk `enabled` saat ini sudah selesai.
  // `isLoading` diturunkan (bukan setState sinkron di dalam effect) agar aman.
  const [hasLoaded, setHasLoaded] = useState(false);
  const isLoading = enabled && !hasLoaded;

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    const controller = new AbortController();

    fetchPublicLeaderboard({ signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        setEntries(result.entries);
        setLeaderboardPublished(result.leaderboardPublished);
        setLoadError(null);
      })
      .catch((error) => {
        if (cancelled || error?.name === 'AbortError') return;
        console.error('[PADECO] Gagal memuat leaderboard publik:', error);
        setLoadError('Leaderboard belum bisa dimuat. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (!cancelled) setHasLoaded(true);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled]);

  return { entries, leaderboardPublished, isLoading, loadError };
}
