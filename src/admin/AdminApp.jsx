import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  ClipboardCheck,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Menu,
  Server,
  Settings,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { Toast } from '../components/Toast';
import { padTwo } from '../utils/format';
import {
  calculateFinalScore,
  calculateSession1Score,
  calculateWeightedScore,
  formatAverageScore,
  formatScoreNumber,
  SESSION1_CRITERIA,
  SESSION2_CRITERIA,
} from '../utils/scoring';
import { ApiError, isAuthError } from '../services/api';
import { fetchCurrentAdmin, logoutAdmin } from '../services/authService';
import { AdminLogin } from './AdminLogin';
import { AdminOverview } from './AdminOverview';
import { AdminScoring } from './AdminScoring';
import { AdminScoringModal } from './AdminScoringModal';
import { AdminSettings } from './AdminSettings';
import { AdminSubmissionModal } from './AdminSubmissionModal';
import { AdminSubmissions } from './AdminSubmissions';
import { GalleryVisibilityPanel } from './GalleryVisibilityPanel';
import { LeaderboardPanel } from './LeaderboardPanel';
import { computeAdminStats } from './adminAnalytics';
import { computeScoringStats } from './scoringFilters';
import { useAdminSubmissions } from './useAdminSubmissions';
import './admin.css';
import './admin-login.css';
import './admin-overview.css';
import './admin-submissions.css';
import './admin-modal.css';
import './admin-settings.css';
import './admin-scoring.css';
import './admin-leaderboard.css';

const NAV_ITEMS = [
  { key: 'ringkasan', label: 'Ringkasan', eyebrow: 'Dashboard', icon: LayoutDashboard },
  { key: 'karya', label: 'Karya Peserta', eyebrow: 'Manajemen', icon: LibraryBig },
  { key: 'penilaian', label: 'Penilaian', eyebrow: 'Juri', icon: ClipboardCheck },
  { key: 'leaderboard', label: 'Leaderboard', eyebrow: 'Rekap Hasil', icon: Trophy },
  { key: 'pengaturan', label: 'Pengaturan', eyebrow: 'Sistem', icon: Settings },
];

function getErrorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function SidebarContent({
  page,
  workCount,
  unscoredCount,
  rankedCount,
  scoringComplete,
  user,
  onNavigate,
  onLogout,
  onCloseDrawer,
}) {
  return (
    <>
      <div className="adm-side-head">
        <button
          type="button"
          className="adm-brand"
          onClick={() => onNavigate('ringkasan')}
          aria-label="PADECO 2026 — kembali ke ringkasan dashboard"
        >
          <span className="adm-brand-logo">
            <img src="/logo-padeco.png" alt="Logo PADECO" width="46" height="46" />
          </span>
          <span className="adm-brand-text">
            <span className="adm-brand-name">
              PADECO <span>2026</span>
            </span>
            <span className="adm-brand-sub">Dashboard Admin</span>
          </span>
        </button>

        {onCloseDrawer && (
          <button
            type="button"
            className="adm-drawer-close"
            onClick={onCloseDrawer}
            aria-label="Tutup menu navigasi"
            autoFocus
          >
            <X size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="adm-nav" aria-label="Navigasi dashboard">
        <p className="adm-nav-label">Menu utama</p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = page === item.key;
          const isLeaderboard = item.key === 'leaderboard';

          return (
            <button
              key={item.key}
              type="button"
              className={`adm-nav-btn ${isActive ? 'is-active' : ''}${
                isLeaderboard && scoringComplete ? ' is-highlight' : ''
              }`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate(item.key)}
            >
              <span className="adm-nav-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={2.1} />
              </span>
              <span className="adm-nav-text">{item.label}</span>
              {item.key === 'karya' && (
                <span className="adm-nav-count" title={`${workCount} karya tampil di galeri`}>
                  {padTwo(workCount)}
                </span>
              )}
              {item.key === 'penilaian' && (
                <span className="adm-nav-count" title={`${unscoredCount} karya tampil belum dinilai`}>
                  {padTwo(unscoredCount)}
                </span>
              )}
              {isLeaderboard && (
                <span
                  className={`adm-nav-count ${scoringComplete ? 'is-live' : ''}`}
                  title={
                    scoringComplete
                      ? `${rankedCount} peserta berperingkat final · penilaian selesai`
                      : `${rankedCount} peserta sudah punya skor final`
                  }
                >
                  {padTwo(rankedCount)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="adm-side-foot">
        {user && (
          <div className="adm-side-user">
            <span className="adm-side-user-avatar" aria-hidden="true">
              <User size={15} strokeWidth={2.2} />
            </span>
            <p>
              <strong>{user.username}</strong>
              <span>{user.email || 'Administrator'}</span>
            </p>
          </div>
        )}

        <div className="adm-side-status">
          <span className="adm-side-status-icon" aria-hidden="true">
            <Server size={16} strokeWidth={2.1} />
          </span>
          <p>
            <strong>Server PADECO 2026</strong>
            <span>Data tersimpan di database server dan sama untuk semua pengunjung.</span>
          </p>
        </div>

        <a href={import.meta.env.BASE_URL} className="adm-side-link">
          <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>Lihat situs publik</span>
        </a>

        <button type="button" className="adm-side-link is-logout" onClick={onLogout}>
          <LogOut size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>Keluar dari dashboard</span>
        </button>

        <p className="adm-side-version">PADECO 2026 · Panel Admin</p>
      </div>
    </>
  );
}

/**
 * Isi dashboard admin. Komponen ini hanya di-mount setelah sesi admin
 * terverifikasi lewat `GET /api/auth/me`, sehingga seluruh state (halaman
 * aktif, modal, data karya) otomatis dibuang saat logout atau sesi berakhir.
 */
function AdminDashboard({ user, notify, onLogout, onSessionInvalid }) {
  const [page, setPage] = useState('ringkasan');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editor, setEditor] = useState(null);
  const [scoreEditor, setScoreEditor] = useState(null);

  const {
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
  } = useAdminSubmissions({ onAuthError: onSessionInvalid });

  const stats = useMemo(() => computeAdminStats(submissions), [submissions]);
  const scoringStats = useMemo(
    () => computeScoringStats(submissions, scoresById),
    [submissions, scoresById],
  );
  const isScoringComplete =
    scoringStats.totalWorks > 0 && scoringStats.finalCount >= scoringStats.totalWorks;
  const currentPageMeta = NAV_ITEMS.find((item) => item.key === page) ?? NAV_ITEMS[0];

  // Kunci scroll & tutup drawer dengan Escape / saat layar melebar.
  useEffect(() => {
    if (!isDrawerOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsDrawerOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsDrawerOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isDrawerOpen]);

  const navigate = useCallback((nextPage) => {
    setPage(nextPage);
    setIsDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAddEditor = useCallback(() => {
    setEditor({ mode: 'add', submission: null });
  }, []);

  const openEditEditor = useCallback((submission) => {
    if (!submission) return;
    setEditor({ mode: 'edit', submission });
  }, []);

  const closeEditor = useCallback(() => setEditor(null), []);

  const openScoring = useCallback(
    (submission) => {
      if (!submission) return;
      setScoreEditor({
        submission,
        score: scoresById[submission.id] ?? null,
      });
    },
    [scoresById],
  );

  const closeScoring = useCallback(() => setScoreEditor(null), []);

  const handleSaveSubmission = useCallback(
    async (payload) => {
      if (!editor) return null;

      if (editor.mode === 'edit' && editor.submission) {
        const updated = await editSubmission(editor.submission.id, payload);
        notify({
          title: 'Perubahan karya tersimpan',
          message: `${updated.members[0]} berhasil diperbarui dan langsung tampil di galeri publik.`,
        });
        return updated;
      }

      const created = await addSubmission(payload);
      notify({
        title: 'Karya berhasil ditambahkan',
        message: `${created.members[0]} sudah tampil di galeri publik PADECO 2026.`,
      });
      return created;
    },
    [editor, addSubmission, editSubmission, notify],
  );

  const handleSaveScore = useCallback(
    async (payload) => {
      if (!scoreEditor) return null;
      const { submission, score } = scoreEditor;
      const session = payload?.session === 1 ? 1 : 2;
      const isUpdate = Boolean(score?.[session === 1 ? 'session1' : 'session2']);

      try {
        const saved = await saveScore(submission.id, payload, { isUpdate });
        const entry = session === 1 ? saved?.session1 : saved?.session2;
        const summary = entry
          ? calculateWeightedScore(
              entry.scores,
              session === 1 ? SESSION1_CRITERIA : SESSION2_CRITERIA,
            )
          : null;
        const sessionScore =
          session === 1
            ? calculateSession1Score(entry?.scores)
            : calculateFinalScore(entry?.scores);
        const sessionLabel = session === 1 ? 'Sesi 1 (Kurasi)' : 'Sesi 2 (Final)';
        const scoreLabel = session === 1 ? 'Skor Sesi 1' : 'Skor Akhir (Sesi 2)';
        const lead = submission.members[0];

        notify({
          title: isUpdate
            ? `Penilaian ${sessionLabel} diperbarui`
            : `Penilaian ${sessionLabel} berhasil disimpan`,
          message:
            summary && sessionScore !== null
              ? `${lead} mendapat total berbobot ${formatScoreNumber(summary.weighted)}/${summary.maxWeight} dan ${scoreLabel} ${formatAverageScore(sessionScore)}/100.`
              : `Penilaian ${sessionLabel} untuk ${lead} berhasil disimpan.`,
        });
        return saved;
      } catch (error) {
        if (isAuthError(error)) throw error;
        notify({
          variant: 'error',
          title: 'Gagal menyimpan penilaian',
          message: getErrorMessage(error, 'Coba beberapa saat lagi.'),
        });
        throw error;
      }
    },
    [scoreEditor, saveScore, notify],
  );

  const handleDeleteSubmission = useCallback(
    async (submission) => {
      try {
        await removeSubmission(submission.id);
        notify({
          title: 'Karya dihapus',
          message: `${submission.members[0]} telah dihapus permanen dari galeri publik.`,
        });
      } catch (error) {
        if (isAuthError(error)) throw error;
        notify({
          variant: 'error',
          title: 'Gagal menghapus karya',
          message: getErrorMessage(error, 'Coba beberapa saat lagi.'),
        });
        throw error;
      }
    },
    [removeSubmission, notify],
  );

  const handleGalleryVisibilityChange = useCallback(
    async (enabled) => {
      try {
        const result = await changeGalleryPublished(enabled);
        notify({
          title: result.galleryPublished
            ? 'Galeri publik ditampilkan'
            : 'Galeri publik disembunyikan',
          message: result.galleryPublished
            ? 'Seluruh karya peserta sekarang dapat dilihat publik di halaman utama.'
            : 'Karya peserta disembunyikan sementara dari publik dan tetap dapat diakses di dashboard admin.',
        });
        return result;
      } catch (error) {
        if (isAuthError(error)) throw error;
        notify({
          variant: 'error',
          title: 'Gagal mengubah status galeri',
          message: getErrorMessage(error, 'Coba beberapa saat lagi.'),
        });
        throw error;
      }
    },
    [changeGalleryPublished, notify],
  );

  const handleClearParticipants = useCallback(async () => {
    try {
      const result = await clearParticipants();
      const scoreNote =
        result.removedScores > 0
          ? ` ${result.removedScores} penilaian karya juga ikut dihapus.`
          : '';

      notify({
        title: 'Semua karya dihapus',
        message:
          result.removed > 0
            ? `${result.removed} karya telah dihapus dari database server.${scoreNote}`
            : 'Tidak ada karya yang perlu dihapus.',
      });
      return result;
    } catch (error) {
      if (isAuthError(error)) throw error;
      notify({
        variant: 'error',
        title: 'Gagal menghapus karya',
        message: getErrorMessage(error, 'Coba beberapa saat lagi.'),
      });
      throw error;
    }
  }, [clearParticipants, notify]);

  const handleDisqualify = useCallback(
    async (submission, reason) => {
      try {
        await disqualify(submission.id, reason);
        notify({
          title: 'Peserta didiskualifikasi (DIS)',
          message: `${submission.members[0]} ditandai DIDISKUALIFIKASI. Data karya & penilaian tetap tersimpan dan dapat dipulihkan kapan saja.`,
        });
        return true;
      } catch (error) {
        if (isAuthError(error)) throw error;
        notify({
          variant: 'error',
          title: 'Gagal mendiskualifikasi peserta',
          message: getErrorMessage(error, 'Coba beberapa saat lagi.'),
        });
        throw error;
      }
    },
    [disqualify, notify],
  );

  const handleReinstate = useCallback(
    async (submission) => {
      try {
        await reinstate(submission.id);
        notify({
          title: 'Diskualifikasi dibatalkan',
          message: `${submission.members[0]} kembali berstatus aktif dan dihitung sebagai kandidat juara pada Leaderboard.`,
        });
        return true;
      } catch (error) {
        if (isAuthError(error)) throw error;
        notify({
          variant: 'error',
          title: 'Gagal memulihkan peserta',
          message: getErrorMessage(error, 'Coba beberapa saat lagi.'),
        });
        throw error;
      }
    },
    [reinstate, notify],
  );

  return (
    <div className="adm-shell">
      <a href="#adm-konten" className="skip-link">
        Langsung ke konten utama
      </a>

      <aside className="adm-sidebar" aria-label="Navigasi samping dashboard">
        <div className="adm-side-panel">
          <SidebarContent
            page={page}
            workCount={stats.totalWorks}
            unscoredCount={scoringStats.unscoredCount}
            rankedCount={scoringStats.finalCount}
            scoringComplete={isScoringComplete}
            user={user}
            onNavigate={navigate}
            onLogout={onLogout}
          />
        </div>
      </aside>

      {isDrawerOpen &&
        createPortal(
          <>
            <button
              type="button"
              className="adm-drawer-backdrop"
              aria-label="Tutup menu navigasi"
              tabIndex={-1}
              onClick={() => setIsDrawerOpen(false)}
            />
            <aside
              id="adm-drawer"
              className="adm-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi dashboard"
            >
              <div className="adm-side-panel">
                <SidebarContent
                  page={page}
                  workCount={stats.totalWorks}
                  unscoredCount={scoringStats.unscoredCount}
                  rankedCount={scoringStats.finalCount}
                  scoringComplete={isScoringComplete}
                  user={user}
                  onNavigate={navigate}
                  onLogout={onLogout}
                  onCloseDrawer={() => setIsDrawerOpen(false)}
                />
              </div>
            </aside>
          </>,
          document.body,
        )}

      <div className="adm-main">
        <header className="adm-topbar">
          <button
            type="button"
            className="adm-menu-btn"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Buka menu navigasi dashboard"
            aria-expanded={isDrawerOpen}
            aria-controls="adm-drawer"
          >
            <Menu size={20} strokeWidth={2.3} aria-hidden="true" />
          </button>

          <div className="adm-topbar-title">
            <p className="adm-topbar-eyebrow">{currentPageMeta.eyebrow}</p>
            <p className="adm-topbar-page">{currentPageMeta.label}</p>
          </div>

          <a href={import.meta.env.BASE_URL} className="adm-topbar-public">
            <span>Situs publik</span>
            <ArrowUpRight size={15} strokeWidth={2.5} aria-hidden="true" />
          </a>
        </header>

        <main id="adm-konten" className="adm-content" tabIndex={-1}>
          <GalleryVisibilityPanel
            galleryPublished={galleryPublished}
            isLoading={isGalleryLoading}
            workCount={stats.totalWorks}
            onChange={handleGalleryVisibilityChange}
          />

          {page === 'ringkasan' && (
            <AdminOverview
              submissions={submissions}
              scoresById={scoresById}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={refresh}
              onNavigate={navigate}
              onAdd={openAddEditor}
            />
          )}

          {page === 'karya' && (
            <AdminSubmissions
              submissions={submissions}
              scoresById={scoresById}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={refresh}
              onAdd={openAddEditor}
              onEdit={openEditEditor}
              onDelete={handleDeleteSubmission}
              onDisqualify={handleDisqualify}
              onReinstate={handleReinstate}
              onNotify={notify}
            />
          )}

          {page === 'penilaian' && (
            <AdminScoring
              submissions={submissions}
              scoresById={scoresById}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={refresh}
              onScore={openScoring}
            />
          )}

          {page === 'leaderboard' && (
            <LeaderboardPanel onAuthError={onSessionInvalid} notify={notify} />
          )}

          {page === 'pengaturan' && (
            <AdminSettings
              submissions={submissions}
              scoresById={scoresById}
              user={user}
              onClearParticipants={handleClearParticipants}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {editor && (
        <AdminSubmissionModal
          key={editor.mode === 'edit' ? `edit-${editor.submission?.id}` : 'add'}
          mode={editor.mode}
          submission={editor.submission}
          onClose={closeEditor}
          onSave={handleSaveSubmission}
        />
      )}

      {scoreEditor && (
        <AdminScoringModal
          key={scoreEditor.submission.id}
          submission={
            submissions.find((item) => item.id === scoreEditor.submission.id) ??
            scoreEditor.submission
          }
          score={scoreEditor.score}
          onClose={closeScoring}
          onSave={handleSaveScore}
          onDisqualify={handleDisqualify}
          onReinstate={handleReinstate}
        />
      )}
    </div>
  );
}

/**
 * Aplikasi dashboard admin.
 *
 * Saat halaman dimuat, status login ditentukan sepenuhnya oleh server lewat
 * `GET /api/auth/me` (cookie HttpOnly ikut terkirim otomatis):
 * - `checking`      → layar pemeriksaan sesi
 * - `authenticated` → panel admin (data dimuat dari endpoint /api/admin)
 * - `unauthenticated` → formulir login
 *
 * Bila endpoint admin membalas 401/403, `handleSessionInvalid` melepas panel
 * admin dan kembali ke login dengan notifikasi yang jelas.
 */
export default function AdminApp() {
  // 'checking' = sedang memeriksa cookie sesi ke server, 'authenticated' | 'unauthenticated'
  const [authStatus, setAuthStatus] = useState('checking');
  const [adminUser, setAdminUser] = useState(null);
  const [loginNotice, setLoginNotice] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = useCallback((input) => {
    setToast({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...input,
    });
  }, []);

  const closeToast = useCallback(() => setToast(null), []);

  /** Dipanggil hook data saat endpoint admin membalas 401/403: tutup akses, kembali ke login. */
  const handleSessionInvalid = useCallback((error) => {
    setAdminUser(null);
    setAuthStatus('unauthenticated');

    if (error?.status === 403) {
      setLoginNotice({
        tone: 'error',
        title: 'Akses ditolak',
        message:
          error.message || 'Akun Anda tidak memiliki izin untuk mengakses Dashboard Admin.',
      });
    } else {
      setLoginNotice({
        tone: 'warning',
        title: 'Sesi berakhir',
        message: error?.message || 'Sesi Anda telah berakhir. Silakan masuk kembali.',
      });
    }
  }, []);

  // Sesi admin ditentukan sepenuhnya oleh server lewat cookie HttpOnly.
  useEffect(() => {
    const controller = new AbortController();

    fetchCurrentAdmin({ signal: controller.signal })
      .then((user) => {
        if (controller.signal.aborted) return;
        setAdminUser(user);
        setAuthStatus('authenticated');
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        setAdminUser(null);
        setAuthStatus('unauthenticated');

        if (error instanceof ApiError && error.status === 403) {
          setLoginNotice({
            tone: 'error',
            title: 'Akses ditolak',
            message:
              error.message || 'Akun Anda tidak memiliki izin untuk mengakses Dashboard Admin.',
          });
        } else if (!(error instanceof ApiError) || error.status !== 401) {
          // 401 saat halaman dimuat = memang belum login (wajar, tanpa notifikasi).
          setLoginNotice({
            tone: 'warning',
            title: 'Server tidak dapat dihubungi',
            message:
              error instanceof Error && error.message
                ? error.message
                : 'Sesi admin belum bisa diperiksa. Coba muat ulang halaman.',
          });
        }
      });

    return () => controller.abort();
  }, []);

  const handleAuthenticated = useCallback(
    (user) => {
      setAdminUser(user);
      setAuthStatus('authenticated');
      setLoginNotice(null);
      notify({
        title: 'Berhasil masuk',
        message:
          user?.username
            ? `Selamat datang, ${user.username}. Anda masuk sebagai administrator PADECO 2026.`
            : 'Selamat datang di Dashboard Admin PADECO 2026.',
      });
    },
    [notify],
  );

  const handleLogout = useCallback(async () => {
    let logoutFailed = false;
    try {
      await logoutAdmin();
    } catch (error) {
      console.error('[PADECO] Gagal mengakhiri sesi di server:', error);
      logoutFailed = true;
    }

    setAdminUser(null);
    setAuthStatus('unauthenticated');
    setLoginNotice(null);

    if (logoutFailed) {
      notify({
        variant: 'error',
        title: 'Sesi belum terhapus di server',
        message:
          'Server tidak dapat dihubungi untuk mengakhiri sesi. Muat ulang halaman atau tutup browser untuk memastikan sesi berakhir.',
      });
    } else {
      notify({
        title: 'Berhasil keluar',
        message: 'Sesi admin telah berakhir. Sampai jumpa kembali!',
      });
    }
  }, [notify]);

  let content;

  if (authStatus === 'checking') {
    content = (
      <div className="adm-auth-loading" role="status" aria-live="polite">
        <span className="adm-auth-loading-logo">
          <img src="/logo-padeco.png" alt="" width="56" height="56" />
        </span>
        <span className="adm-spinner" aria-hidden="true" />
        <p>Memeriksa sesi admin...</p>
      </div>
    );
  } else if (authStatus === 'authenticated') {
    content = (
      <AdminDashboard
        user={adminUser}
        notify={notify}
        onLogout={handleLogout}
        onSessionInvalid={handleSessionInvalid}
      />
    );
  } else {
    content = (
      <AdminLogin
        onAuthenticated={handleAuthenticated}
        notice={loginNotice}
        onDismissNotice={() => setLoginNotice(null)}
      />
    );
  }

  return (
    <>
      {content}
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
