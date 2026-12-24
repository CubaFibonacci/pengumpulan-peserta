import { useCallback, useEffect, useRef, useState } from 'react';
import { isAuthError } from '../services/api';
import { normalizeScoreRecord } from '../utils/scoring';
import {
  addAdminSubmission,
  clearUserSubmissions,
  deleteSubmission,
  disqualifySubmission,
  fetchGallerySettings,
  listAdminScoreRecords,
  listAdminSubmissions,
  reinstateSubmission,
  saveScoreRecord,
  updateGalleryPublished,
  updateSubmission,
} from '../services/submissionService';

/**
 * Memetakan daftar record penilaian admin menjadi map `{ [submissionId]: record }`.
 * Record legacy / rusak dinormalkan lewat `normalizeScoreRecord`; yang invalid dilewati.
 */
export function toScoreMap(records) {
  const map = {};
  for (const record of records ?? []) {
    const normalized = normalizeScoreRecord(record);
    if (normalized) map[normalized.submissionId] = normalized;
  }
  return map;
}

/**
 * State data untuk dashboard admin.
 *
 * - Memuat seluruh karya peserta beserta penilaian juri dari endpoint admin
 *   (`/api/admin/...`) yang dilindungi cookie sesi.
 * - Hook ini dipakai di dalam panel admin yang hanya di-mount saat sesi sudah
 *   terverifikasi, sehingga state otomatis bersih ketika admin logout.
 * - Bila server membalas 401/403, `onAuthError(error)` dipanggil agar dashboard
 *   dapat menutup akses dan kembali ke halaman login.
 *
 * @param {{ onAuthError?: (error: import('../services/api').ApiError) => void }} [options]
 */
export function useAdminSubmissions({ onAuthError } = {}) {
  const [submissions, setSubmissions] = useState([]);
  const [scoresById, setScoresById] = useState({});
  const [galleryPublished, setGalleryPublished] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isGalleryLoading, setIsGalleryLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const requestIdRef = useRef(0);
  const onAuthErrorRef = useRef(onAuthError);

  useEffect(() => {
    onAuthErrorRef.current = onAuthError;
  }, [onAuthError]);

  /** @returns {boolean} true bila error adalah 401/403 dan sudah diteruskan ke AdminApp. */
  const notifyIfAuthError = useCallback((error) => {
    if (!isAuthError(error)) return false;
    onAuthErrorRef.current?.(error);
    return true;
  }, []);

  const refresh = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    try {
      const [data, scoreRecords, gallery] = await Promise.all([
        listAdminSubmissions(),
        listAdminScoreRecords(),
        fetchGallerySettings(),
      ]);
      if (requestIdRef.current !== requestId) return data;
      setSubmissions(data);
      setScoresById(toScoreMap(scoreRecords));
      setGalleryPublished(gallery.galleryPublished);
      setLoadError(null);
      return data;
    } catch (error) {
      if (requestIdRef.current !== requestId) return null;
      if (notifyIfAuthError(error)) {
        setLoadError(null);
        return null;
      }
      console.error('[PADECO] Gagal memuat data admin:', error);
      setLoadError('Daftar karya belum bisa dimuat. Coba muat ulang halaman.');
      return null;
    } finally {
      if (requestIdRef.current === requestId) setIsLoading(false);
    }
  }, [notifyIfAuthError]);

  // Muat data awal saat panel admin muncul di layar.
  useEffect(() => {
    let cancelled = false;

    Promise.all([listAdminSubmissions(), listAdminScoreRecords(), fetchGallerySettings()])
      .then(([data, scoreRecords, gallery]) => {
        if (cancelled) return;
        setSubmissions(data);
        setScoresById(toScoreMap(scoreRecords));
        setGalleryPublished(gallery.galleryPublished);
        setIsGalleryLoading(false);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        if (!notifyIfAuthError(error)) {
          console.error('[PADECO] Gagal memuat data admin:', error);
          setLoadError('Daftar karya belum bisa dimuat. Coba muat ulang halaman.');
        } else {
          setLoadError(null);
        }
        setIsGalleryLoading(false);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      // Abaikan respons refresh yang datang setelah komponen dilepas.
      requestIdRef.current += 1;
    };
  }, [notifyIfAuthError]);

  /** Menjalankan operasi tulis; error 401/403 diteruskan ke penangan sesi. */
  const runMutation = useCallback(
    async (operation) => {
      try {
        return await operation();
      } catch (error) {
        notifyIfAuthError(error);
        throw error;
      }
    },
    [notifyIfAuthError],
  );

  const addSubmission = useCallback(
    async (payload) => {
      const created = await runMutation(() => addAdminSubmission(payload));
      await refresh();
      return created;
    },
    [refresh, runMutation],
  );

  const editSubmission = useCallback(
    async (id, payload) => {
      const updated = await runMutation(() => updateSubmission(id, payload));
      await refresh();
      return updated;
    },
    [refresh, runMutation],
  );

  const removeSubmission = useCallback(
    async (id) => {
      const result = await runMutation(() => deleteSubmission(id));
      await refresh();
      return result;
    },
    [refresh, runMutation],
  );

  const clearParticipants = useCallback(async () => {
    const result = await runMutation(() => clearUserSubmissions());
    await refresh();
    return result;
  }, [refresh, runMutation]);

  /** Tandai peserta sebagai didiskualifikasi (DIS) dengan alasan; data tetap utuh. */
  const disqualify = useCallback(
    async (id, reason) => {
      const updated = await runMutation(() => disqualifySubmission(id, reason));
      await refresh();
      return updated;
    },
    [refresh, runMutation],
  );

  /** Batalkan diskualifikasi sehingga peserta kembali berstatus aktif. */
  const reinstate = useCallback(
    async (id) => {
      const updated = await runMutation(() => reinstateSubmission(id));
      await refresh();
      return updated;
    },
    [refresh, runMutation],
  );

  const saveScore = useCallback(
    async (submissionId, payload, options = {}) => {
      const record = await runMutation(() => saveScoreRecord(submissionId, payload, options));
      await refresh();
      return record;
    },
    [refresh, runMutation],
  );

  const changeGalleryPublished = useCallback(
    async (enabled) => {
      const result = await runMutation(() => updateGalleryPublished(enabled));
      setGalleryPublished(result.galleryPublished);
      return result;
    },
    [runMutation],
  );

  return {
    submissions,
    scoresById,
    galleryPublished,
    isGalleryLoading,
    isLoading,
    loadError,
    refresh,
    addSubmission,
    editSubmission,
    removeSubmission,
    clearParticipants,
    disqualify,
    reinstate,
    saveScore,
    changeGalleryPublished,
  };
}
