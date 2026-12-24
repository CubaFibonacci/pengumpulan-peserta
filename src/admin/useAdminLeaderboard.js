import { useCallback, useEffect, useRef, useState } from 'react';
import { isAuthError } from '../services/api';
import {
  fetchAdminLeaderboard,
  fetchLeaderboardSettings,
  updateLeaderboardPublished,
} from '../services/submissionService';

/**
 * State data untuk panel Leaderboard & rekap hasil peserta di dashboard admin.
 *
 * - Memuat peringkat lengkap dari `GET /api/admin/leaderboard?mode=...` (dilindungi
 *   cookie sesi admin). Peringkat & tie-breaker deterministik dihitung di server.
 * - Memuat status publikasi leaderboard dari `GET /api/admin/settings/leaderboard`.
 * - Bila server membalas 401/403, `onAuthError(error)` dipanggil agar dashboard
 *   dapat menutup akses dan kembali ke halaman login.
 *
 * @param {{ mode?: 'final' | 'session1', onAuthError?: (error: import('../services/api').ApiError) => void }} [options]
 */
export function useAdminLeaderboard({ mode = 'final', onAuthError } = {}) {
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState(null);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [leaderboardPublished, setLeaderboardPublished] = useState(false);
  const [loadedMode, setLoadedMode] = useState(null);
  const [isSettingsLoading, setIsSettingsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const requestIdRef = useRef(0);
  const onAuthErrorRef = useRef(onAuthError);

  // Status "sedang memuat" diturunkan dari perbedaan mode aktif vs mode yang
  // sudah selesai dimuat, sehingga tidak perlu setState sinkron di dalam effect.
  const isLoading = loadedMode !== mode;

  useEffect(() => {
    onAuthErrorRef.current = onAuthError;
  }, [onAuthError]);

  /** @returns {boolean} true bila error adalah 401/403 dan sudah diteruskan ke AdminApp. */
  const notifyIfAuthError = useCallback((error) => {
    if (!isAuthError(error)) return false;
    onAuthErrorRef.current?.(error);
    return true;
  }, []);

  // Status publikasi leaderboard (dimuat sekali saat panel muncul).
  useEffect(() => {
    let cancelled = false;

    fetchLeaderboardSettings()
      .then((result) => {
        if (cancelled) return;
        setLeaderboardPublished(result.leaderboardPublished);
      })
      .catch((error) => {
        if (cancelled) return;
        if (!notifyIfAuthError(error)) {
          console.error('[PADECO] Gagal memuat status leaderboard:', error);
        }
      })
      .finally(() => {
        if (!cancelled) setIsSettingsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [notifyIfAuthError]);

  // Peringkat lengkap, dimuat ulang saat mode berubah.
  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    fetchAdminLeaderboard({ mode })
      .then((result) => {
        if (requestIdRef.current !== requestId) return;
        setEntries(Array.isArray(result.leaderboard?.entries) ? result.leaderboard.entries : []);
        setSummary(result.leaderboard?.summary ?? null);
        setGeneratedAt(result.leaderboard?.generatedAt ?? null);
        setLeaderboardPublished(result.leaderboardPublished);
        setLoadError(null);
      })
      .catch((error) => {
        if (requestIdRef.current !== requestId) return;
        if (notifyIfAuthError(error)) {
          setLoadError(null);
          return;
        }
        console.error('[PADECO] Gagal memuat leaderboard:', error);
        setLoadError('Leaderboard belum bisa dimuat. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (requestIdRef.current === requestId) setLoadedMode(mode);
      });

    return () => {
      requestIdRef.current += 1;
    };
  }, [mode, notifyIfAuthError]);

  /** Publikasikan / sembunyikan leaderboard; error 401/403 diteruskan ke penangan sesi. */
  const changeLeaderboardPublished = useCallback(
    async (enabled) => {
      let result;
      try {
        result = await updateLeaderboardPublished(enabled);
      } catch (error) {
        notifyIfAuthError(error);
        throw error;
      }
      setLeaderboardPublished(result.leaderboardPublished);
      return result;
    },
    [notifyIfAuthError],
  );

  return {
    entries,
    summary,
    generatedAt,
    leaderboardPublished,
    isLoading,
    isSettingsLoading,
    loadError,
    changeLeaderboardPublished,
  };
}
