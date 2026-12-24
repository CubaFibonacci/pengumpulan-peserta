import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSubmission,
  fetchPublicGallery,
  listScoreRecords,
  sortByNewest,
} from '../services/submissionService';
import { normalizeSearchText } from '../utils/format';

function toScoreMap(records) {
  const map = {};
  for (const record of Array.isArray(records) ? records : []) {
    if (!record?.submissionId) continue;
    map[record.submissionId] = record;
  }
  return map;
}

/**
 * Mengelola daftar karya, penilaian juri, statistik, dan proses pengiriman
 * untuk portal publik. Data diambil dari API `/api/submissions` dan `/api/scores`.
 */
export function useSubmissions() {
  const [submissions, setSubmissions] = useState([]);
  const [scoresById, setScoresById] = useState({});
  const [totalWorksCount, setTotalWorksCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const requestIdRef = useRef(0);

  const loadGallery = useCallback(async ({ signal } = {}) => {
    const gallery = await fetchPublicGallery({ signal });
    const safeGallery = {
      submissions: Array.isArray(gallery?.submissions) ? gallery.submissions.filter(Boolean) : [],
      galleryPublished: gallery?.galleryPublished === true,
      count: Number.isFinite(Number(gallery?.count)) ? Number(gallery.count) : 0,
    };

    let scoreRecords = [];
    if (safeGallery.galleryPublished) {
      try {
        scoreRecords = await listScoreRecords();
      } catch (error) {
        if (error?.name !== 'AbortError') {
          console.error('[PADECO] Gagal memuat skor publik (galeri tetap ditampilkan):', error);
        }
      }
    }

    return { gallery: safeGallery, scoreRecords };
  }, []);

  const refresh = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    try {
      const { gallery, scoreRecords } = await loadGallery();
      if (requestIdRef.current !== requestId) return;
      setSubmissions(gallery.submissions);
      setScoresById(toScoreMap(scoreRecords));
      setTotalWorksCount(gallery.count);
      setLoadError(null);
    } catch (error) {
      if (requestIdRef.current !== requestId) return;
      console.error('[PADECO] Gagal memuat karya:', error);
      setLoadError('Daftar karya belum bisa dimuat. Coba muat ulang halaman.');
    } finally {
      if (requestIdRef.current === requestId) setIsLoading(false);
    }
  }, [loadGallery]);

  // Muat data awal dari API.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    loadGallery({ signal: controller.signal })
      .then(({ gallery, scoreRecords }) => {
        if (cancelled) return;
        setSubmissions(gallery.submissions);
        setScoresById(toScoreMap(scoreRecords));
        setTotalWorksCount(gallery.count);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((error) => {
        if (cancelled || error?.name === 'AbortError') return;
        console.error('[PADECO] Gagal memuat karya:', error);
        setLoadError('Daftar karya belum bisa dimuat. Coba muat ulang halaman.');
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
      // Abaikan respons refresh yang datang setelah komponen dilepas.
      requestIdRef.current += 1;
    };
  }, [loadGallery]);

  const addSubmission = useCallback(async (payload, { galleryPublished = false } = {}) => {
    const created = await createSubmission(payload);
    setTotalWorksCount((previous) => previous + 1);
    if (galleryPublished) {
      setSubmissions((previous) =>
        sortByNewest([created, ...previous.filter((item) => item.id !== created.id)]),
      );
    }
    return created;
  }, []);

  const stats = useMemo(() => {
    const institutions = new Set(
      submissions.map((item) => normalizeSearchText(item?.institution)).filter(Boolean),
    );

    return {
      totalWorks: totalWorksCount,
      totalInstitutions: institutions.size,
      totalNames: submissions.reduce(
        (total, item) => total + (Array.isArray(item?.members) ? item.members.length : 0),
        0,
      ),
    };
  }, [submissions, totalWorksCount]);

  return { submissions, scoresById, isLoading, loadError, stats, addSubmission, refresh };
}
