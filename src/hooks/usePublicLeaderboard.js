import { useCallback, useEffect, useState } from 'react';
import { fetchPublicLeaderboard } from '../services/submissionService';

/**
 * State data untuk Leaderboard publik di halaman utama (tanpa login).
 *
 * - Memuat peringkat & rekap hasil peserta dari endpoint publik `GET /api/leaderboard`.
 *   Endpoint ini **tidak** dilindungi JWT admin; selama `leaderboard_published = 'false'`
 *   server hanya mengirim daftar kosong sehingga peringkat tidak pernah bocor.
 * - Hanya mengambil data saat `enabled` bernilai `true` (admin sudah mempublikasikan)
 *   agar halaman publik tidak memanggil endpoint yang belum perlu.
 * - Peserta berstatus **DIS** dikecualikan dari peringkat aktif dan dikembalikan
 *   terpisah pada properti `disqualified`.
 *
 * @param {{ enabled?: boolean }} [options]
 * @returns {{ entries: Array<object>, disqualified: Array<object>, leaderboardPublished: boolean, isLoading: boolean, loadError: string | null, retry: () => void }}
 */
export function usePublicLeaderboard({ enabled = false } = {}) {
  const [entries, setEntries] = useState([]);
  const [disqualified, setDisqualified] = useState([]);
  const [leaderboardPublished, setLeaderboardPublished] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  // Penanda permintaan mana yang sudah selesai; `isLoading` diturunkan (bukan
  // setState sinkron di dalam effect) agar aman dan otomatis reset saat retry.
  const [completedKey, setCompletedKey] = useState(null);
  const requestKey = enabled ? `on-${reloadTick}` : null;
  const isLoading = Boolean(enabled) && completedKey !== requestKey;

  const retry = useCallback(() => {
    setLoadError(null);
    setReloadTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;
    const controller = new AbortController();
    const currentKey = `on-${reloadTick}`;

    fetchPublicLeaderboard({ signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        const published = result?.leaderboardPublished === true;
        const safeEntries =
          published && Array.isArray(result?.entries) ? result.entries.filter(Boolean) : [];
        const safeDisqualified =
          published && Array.isArray(result?.disqualified)
            ? result.disqualified.filter(Boolean)
            : [];
        setEntries(safeEntries);
        setDisqualified(safeDisqualified);
        setLeaderboardPublished(published);
        setLoadError(null);
      })
      .catch((error) => {
        if (cancelled || error?.name === 'AbortError') return;
        console.error('[PADECO] Gagal memuat leaderboard publik:', error);
        setEntries([]);
        setDisqualified([]);
        setLoadError('Leaderboard belum bisa dimuat. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (!cancelled) setCompletedKey(currentKey);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [enabled, reloadTick]);

  return {
    entries: enabled ? entries : [],
    disqualified: enabled ? disqualified : [],
    leaderboardPublished: enabled && leaderboardPublished,
    isLoading,
    loadError: enabled ? loadError : null,
    retry,
  };
}
