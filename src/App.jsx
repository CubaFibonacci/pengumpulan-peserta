import { useCallback, useEffect, useMemo, useState } from 'react';
import { Footer } from './components/Footer';
import { GallerySection } from './components/GallerySection';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { LeaderboardSection } from './components/LeaderboardSection';
import { Marquee } from './components/Marquee';
import { ParticipantDetailModal } from './components/ParticipantDetailModal';
import { SubmissionSection } from './components/SubmissionSection';
import { Toast } from './components/Toast';
import { useScrollReveal } from './hooks/useScrollReveal';
import { useSubmissionStatus } from './hooks/useSubmissionStatus';
import { useSubmissions } from './hooks/useSubmissions';
import {
  buildParticipantHash,
  findSubmissionByParticipantHash,
  isParticipantHash,
} from './utils/slug';

/**
 * Mengganti hash URL tanpa menambah riwayat atau memuat ulang halaman.
 * Dipakai untuk tautan langsung peserta (`#peserta-slug`) saat modal dibuka/ditutup.
 */
function replaceLocationHash(hash) {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', `${pathname}${search}${hash}`);
}

export default function App() {
  const { submissions, scoresById, isLoading, loadError, stats, addSubmission, refresh } =
    useSubmissions();
  const {
    isClosed,
    deadline,
    deadlineLabel,
    galleryPublished,
    leaderboardPublished,
    isLoading: isStatusLoading,
  } = useSubmissionStatus();
  const [toast, setToast] = useState(null);
  const [galleryFocus, setGalleryFocus] = useState({ key: 0, highlightId: null });
  const [activeParticipantId, setActiveParticipantId] = useState(null);

  // `galleryFocus.key` berubah saat galeri di-remount, sehingga elemen reveal baru ikut diamati.
  useScrollReveal(galleryFocus.key);

  const closeToast = useCallback(() => setToast(null), []);

  const safeSubmissions = useMemo(
    () => (Array.isArray(submissions) ? submissions : []),
    [submissions],
  );
  const safeScoresById = scoresById && typeof scoresById === 'object' ? scoresById : {};

  const activeParticipant = useMemo(
    () => safeSubmissions.find((item) => item?.id === activeParticipantId) ?? null,
    [safeSubmissions, activeParticipantId],
  );

  const openParticipant = useCallback(
    (submission) => {
      if (!submission) return;
      setActiveParticipantId(submission.id);

      const hash = buildParticipantHash(submission, safeSubmissions);
      if (hash && window.location.hash !== hash) {
        replaceLocationHash(hash);
      }
    },
    [safeSubmissions],
  );

  const closeParticipant = useCallback(() => {
    setActiveParticipantId(null);
    if (isParticipantHash(window.location.hash)) {
      replaceLocationHash('');
    }
  }, []);

  // Tautan langsung `#peserta-slug`: buka modal otomatis setelah data selesai dimuat,
  // dan ikuti perubahan hash (mis. pengguna menempel hash lain di bilah alamat).
  useEffect(() => {
    if (isLoading) return undefined;

    const syncFromHash = () => {
      const hash = window.location.hash;
      if (!isParticipantHash(hash)) {
        setActiveParticipantId(null);
        return;
      }

      const match = findSubmissionByParticipantHash(submissions, hash);
      setActiveParticipantId(match ? match.id : null);
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [submissions, isLoading]);

  const handleCreateSubmission = useCallback(
    async (payload) => {
      const created = await addSubmission(payload, { galleryPublished });

      if (galleryPublished) {
        setToast({
          id: created.id,
          title: 'Karya berhasil dikirim!',
          message: 'Karyamu sudah tampil di galeri publik PADECO 2026.',
          actionLabel: 'Lihat karya',
          onAction: () => {
            setGalleryFocus((previous) => ({
              key: previous.key + 1,
              highlightId: created.id,
            }));
          },
        });
      } else {
        setToast({
          id: created.id,
          title: 'Karya berhasil dikumpulkan!',
          message:
            'Karya berhasil dikumpulkan dan telah diterima panitia. Hasil karya akan dipublikasikan setelah tahap penilaian selesai.',
        });
      }

      return created;
    },
    [addSubmission, galleryPublished],
  );

  return (
    <>
      <a href="#konten" className="skip-link">
        Langsung ke konten utama
      </a>

      <Header leaderboardPublished={leaderboardPublished === true} />

      <main id="konten" tabIndex={-1}>
        <Hero
          stats={stats}
          deadlineIso={deadline}
          deadlineLabel={deadlineLabel}
          galleryPublished={galleryPublished}
        />
        <Marquee />
        <SubmissionSection
          onCreate={handleCreateSubmission}
          isClosed={isClosed}
          deadlineIso={deadline}
          deadlineLabel={deadlineLabel}
          galleryPublished={galleryPublished}
        />
        <GallerySection
          key={galleryFocus.key}
          submissions={safeSubmissions}
          scoresById={safeScoresById}
          isLoading={isLoading || isStatusLoading}
          loadError={loadError}
          onRetry={refresh}
          onOpenParticipant={openParticipant}
          initialHighlightId={galleryFocus.highlightId}
          galleryPublished={galleryPublished}
        />
        <LeaderboardSection
          published={leaderboardPublished === true}
          submissions={safeSubmissions}
          onOpenParticipant={openParticipant}
        />
      </main>

      <Footer />

      {activeParticipant && (
        <ParticipantDetailModal
          key={activeParticipant.id}
          submission={activeParticipant}
          score={safeScoresById[activeParticipant.id] ?? null}
          submissions={safeSubmissions}
          onClose={closeParticipant}
        />
      )}

      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
