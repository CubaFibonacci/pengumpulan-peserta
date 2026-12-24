import { useEffect, useMemo, useState } from 'react';
import { APP_CONFIG } from '../config/app';
import { fetchServerStatus } from '../services/submissionService';

/** Nilai cadangan (fallback) bila server belum/tidak dapat dihubungi. */
const FALLBACK = {
  isClosed: false,
  deadline: APP_CONFIG.deadlineIso,
  deadlineLabel: APP_CONFIG.deadlineLabel,
  galleryPublished: false,
  leaderboardPublished: false,
};

/**
 * Status batas pengumpulan karya dari server agar sinkron dengan waktu server.
 *
 * - Saat halaman dimuat, status resmi diambil dari `GET /api/status`.
 * - Bila permintaan gagal (mis. offline), tampilan memakai nilai cadangan dari
 *   `APP_CONFIG` dan server tetap menjadi penentu akhir saat karya dikirim.
 * - Penjaga lokal (`now > deadline`) menutup tampilan otomatis begitu batas
 *   waktu terlewat saat halaman sudah terbuka, memakai deadline dari server.
 *
 * @returns {{ isClosed: boolean, deadline: string, deadlineLabel: string, galleryPublished: boolean, leaderboardPublished: boolean, isLoading: boolean }}
 */
export function useSubmissionStatus() {
  const [status, setStatus] = useState({ ...FALLBACK, isLoading: true });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();

    fetchServerStatus({ signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!data || typeof data !== 'object') {
          setStatus((previous) => ({ ...previous, isLoading: false }));
          return;
        }
        setStatus({
          isClosed: Boolean(data?.isClosed),
          deadline: data?.deadline || FALLBACK.deadline,
          deadlineLabel: data?.deadlineLabel || FALLBACK.deadlineLabel,
          galleryPublished: data?.galleryPublished === true,
          leaderboardPublished: data?.leaderboardPublished === true,
          isLoading: false,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        console.error('[PADECO] Gagal memuat status batas pengumpulan:', error);
        setStatus((previous) => ({ ...previous, isLoading: false }));
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const deadlineMs = useMemo(() => new Date(status.deadline).getTime(), [status.deadline]);
  const isClosed = status.isClosed || (Number.isFinite(deadlineMs) && now > deadlineMs);

  return { ...status, isClosed };
}
