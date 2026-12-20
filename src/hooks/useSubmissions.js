import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSubmission,
  listScoreRecords,
  listSubmissions,
  sortByNewest,
} from '../services/submissionService';
import { normalizeSearchText } from '../utils/format';

function toScoreMap(records) {
  const map = {};
  for (const record of records ?? []) {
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
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    try {
      const [data, scoreRecords] = await Promise.all([listSubmissions(), listScoreRecords()]);
      if (requestIdRef.current !== requestId) return;
      setSubmissions(data);
      setScoresById(toScoreMap(scoreRecords));
      setLoadError(null);
    } catch (error) {
      if (requestIdRef.current !== requestId) return;
      console.error('[PADECO] Gagal memuat karya:', error);
      setLoadError('Daftar karya belum bisa dimuat. Coba muat ulang halaman.');
    } finally {
      if (requestIdRef.current === requestId) setIsLoading(false);
    }
  }, []);

  // Muat data awal dari API.
  useEffect(() => {
    let cancelled = false;

    Promise.all([listSubmissions(), listScoreRecords()])
      .then(([data, scoreRecords]) => {
        if (cancelled) return;
        setSubmissions(data);
        setScoresById(toScoreMap(scoreRecords));
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('[PADECO] Gagal memuat karya:', error);
        setLoadError('Daftar karya belum bisa dimuat. Coba muat ulang halaman.');
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      // Abaikan respons refresh yang datang setelah komponen dilepas.
      requestIdRef.current += 1;
    };
  }, []);

  const addSubmission = useCallback(async (payload) => {
    const created = await createSubmission(payload);
    setSubmissions((previous) =>
      sortByNewest([created, ...previous.filter((item) => item.id !== created.id)]),
    );
    return created;
  }, []);

  const stats = useMemo(() => {
    const institutions = new Set(
      submissions.map((item) => normalizeSearchText(item.institution)).filter(Boolean),
    );

    return {
      totalWorks: submissions.length,
      totalInstitutions: institutions.size,
      totalNames: submissions.reduce((total, item) => total + item.members.length, 0),
    };
  }, [submissions]);

  return { submissions, scoresById, isLoading, loadError, stats, addSubmission, refresh };
}
