import { useMemo, useRef, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Crown,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  Inbox,
  Medal,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { isAuthError } from '../services/api';
import { getPageNumbers } from '../utils/pagination';
import { padTwo } from '../utils/format';
import { getWibDateStamp } from '../utils/csv';
import { downloadTextFile } from '../utils/download';
import { formatAverageScore, getScoreStatusLabel } from '../utils/scoring';
import {
  LEADERBOARD_MODE_TABS,
  LEADERBOARD_STATUS_TABS,
  buildLeaderboardExport,
  filterLeaderboardEntries,
  getLeaderboardStatusCounts,
  getTopEntries,
  isLeaderboardComplete,
  leaderboardToCsv,
} from './leaderboardFilters';
import { useAdminLeaderboard } from './useAdminLeaderboard';
import { ConfirmDialog } from './ConfirmDialog';
import { DisqualificationBadge } from './DisqualificationBadge';

const PAGE_SIZE = 10;

function StatusBadge({ status }) {
  const toneClass =
    status === 'final' ? 'is-final' : status === 'session1' ? 'is-session1' : 'is-unscored';
  const Icon = status === 'final' ? CheckCircle2 : status === 'session1' ? ClipboardCheck : Clock;

  return (
    <span className={`adm-score-status ${toneClass}`}>
      <Icon size={12} strokeWidth={2.6} aria-hidden="true" />
      <span>{getScoreStatusLabel(status)}</span>
    </span>
  );
}

function RankBadge({ rank }) {
  if (typeof rank !== 'number' || rank < 1) {
    return (
      <span className="adm-lb-rank is-none" title="Belum masuk peringkat">
        &mdash;
      </span>
    );
  }

  const tone = rank === 1 ? 'is-gold' : rank === 2 ? 'is-silver' : rank === 3 ? 'is-bronze' : 'is-plain';
  return (
    <span className={`adm-lb-rank ${tone}`} title={`Peringkat #${rank}`}>
      #{rank}
    </span>
  );
}

function ScoreCell({ score, hint }) {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return (
      <div className="adm-score-total is-empty">
        <p className="adm-score-total-main">
          <span className="adm-score-dash">&mdash;</span>
        </p>
        <p className="adm-score-total-sub">{hint}</p>
      </div>
    );
  }

  return (
    <div className="adm-score-total">
      <p className="adm-score-total-main">
        <strong>{formatAverageScore(score)}</strong>
        <span>/ 100</span>
      </p>
      <p className="adm-score-total-sub">Skala 0&ndash;100</p>
    </div>
  );
}

function PodiumCard({ entry, mode }) {
  const lead = entry.leadName || entry.members?.[0] || 'Tanpa nama';
  const tone =
    entry.rank === 1 ? 'is-gold' : entry.rank === 2 ? 'is-silver' : entry.rank === 3 ? 'is-bronze' : 'is-plain';
  const medal =
    entry.rank === 1
      ? 'Juara 1'
      : entry.rank === 2
        ? 'Juara 2'
        : entry.rank === 3
          ? 'Juara 3'
          : `Peringkat ${entry.rank}`;
  const primary = mode === 'session1' ? entry.session1Score : entry.finalScore;
  const primaryLabel = mode === 'session1' ? 'Skor Sesi 1 (Kurasi)' : 'Skor Final (Sesi 2)';
  const secondary = mode === 'session1' ? entry.finalScore : entry.session1Score;
  const secondaryLabel = mode === 'session1' ? 'Skor Final' : 'Skor Sesi 1';

  return (
    <li className={`adm-lb-podium-card ${tone}`}>
      <div className="adm-lb-podium-head">
        <span className="adm-lb-podium-rank">
          <Medal size={14} strokeWidth={2.3} aria-hidden="true" />#{entry.rank}
        </span>
        <span className="adm-lb-podium-medal">{medal}</span>
      </div>
      <p className="adm-lb-podium-name" title={entry.members?.join(', ')}>
        {lead}
      </p>
      <p className="adm-lb-podium-inst" title={entry.institution}>
        <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
        <span>{entry.institution || '—'}</span>
      </p>
      <div className="adm-lb-podium-score">
        <p className="adm-lb-podium-score-label">{primaryLabel}</p>
        <p className="adm-lb-podium-score-value">
          <strong>{primary !== null ? formatAverageScore(primary) : '—'}</strong>
          <span>/ 100</span>
        </p>
      </div>
      <p className="adm-lb-podium-secondary">
        {secondaryLabel}: {secondary !== null ? formatAverageScore(secondary) : '—'}
      </p>
      <div className="adm-lb-podium-badge">
        <StatusBadge status={entry.status} />
      </div>
    </li>
  );
}

/**
 * Panel Leaderboard & rekap hasil seluruh peserta PADECO 2026.
 *
 * - Peringkat (dengan tie-breaker deterministik) dihitung server dan diambil
 *   dari endpoint admin `GET /api/admin/leaderboard` (dilindungi JWT admin).
 * - Top 5 ditampilkan sebagai kartu khusus; seluruh peserta lainnya tampil di
 *   tabel/daftar lengkap dengan pencarian, filter cabang/status, dan paginasi.
 * - Toggle publikasi (`isLeaderboardPublished`, default false) menyembunyikan
 *   peringkat dari publik sampai admin mempublikasikannya.
 */
export function LeaderboardPanel({ onAuthError, notify }) {
  const [mode, setMode] = useState('final');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [confirmPublish, setConfirmPublish] = useState(null);
  const searchInputRef = useRef(null);
  const managerRef = useRef(null);

  const {
    entries,
    summary,
    generatedAt,
    leaderboardPublished,
    isLoading,
    isSettingsLoading,
    loadError,
    changeLeaderboardPublished,
  } = useAdminLeaderboard({ mode, onAuthError });

  const counts = useMemo(() => getLeaderboardStatusCounts(entries), [entries]);
  const topEntries = useMemo(() => getTopEntries(entries, 5), [entries]);
  const filtered = useMemo(
    () => filterLeaderboardEntries(entries, { query, status }),
    [entries, query, status],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = useMemo(
    () => filtered.slice(startIndex, startIndex + PAGE_SIZE),
    [filtered, startIndex],
  );
  const pageNumbers = useMemo(() => getPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const isComplete = isLeaderboardComplete(summary);
  const hasActiveFilters = query.trim() !== '' || status !== 'all';
  const showPodium = !hasActiveFilters && topEntries.length > 0;
  const modeLabel = mode === 'session1' ? 'Sesi 1 (Kurasi)' : 'Final (Sesi 2)';

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setPage(1);
  };

  const handleQueryChange = (event) => {
    setQuery(event.target.value);
    setPage(1);
  };

  const handleStatusChange = (nextStatus) => {
    setStatus(nextStatus);
    setPage(1);
  };

  const clearSearch = () => {
    setQuery('');
    setPage(1);
    searchInputRef.current?.focus();
  };

  const resetFilters = () => {
    setQuery('');
    setStatus('all');
    setPage(1);
    searchInputRef.current?.focus();
  };

  const goToPage = (nextPage) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setPage(clamped);

    const manager = managerRef.current;
    if (!manager) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = manager.getBoundingClientRect().top + window.scrollY - 88;
    window.scrollTo({ top, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    const filename = `padeco-2026-leaderboard-${getWibDateStamp()}.csv`;
    downloadTextFile(filename, leaderboardToCsv(entries), 'text/csv;charset=utf-8');
    notify?.({
      title: 'CSV leaderboard berhasil diunduh',
      message: `${entries.length} peserta (mode ${modeLabel}) diekspor ke berkas ${filename}.`,
    });
  };

  const handleExportJson = () => {
    if (entries.length === 0) return;
    const payload = buildLeaderboardExport(entries, { mode, summary, generatedAt });
    const filename = `padeco-2026-leaderboard-${getWibDateStamp()}.json`;
    downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    notify?.({
      title: 'JSON leaderboard berhasil diunduh',
      message: `${entries.length} peserta (mode ${modeLabel}) diekspor ke berkas ${filename}.`,
    });
  };

  const handlePublishChange = async (enabled) => {
    try {
      const result = await changeLeaderboardPublished(enabled);
      notify?.({
        title: result.leaderboardPublished
          ? 'Leaderboard dipublikasikan'
          : 'Leaderboard disembunyikan',
        message: result.leaderboardPublished
          ? 'Peringkat & rekap hasil peserta sekarang dapat dilihat publik.'
          : 'Peringkat disembunyikan dari publik dan tetap tersedia di dashboard admin.',
      });
      return result;
    } catch (error) {
      if (isAuthError(error)) throw error;
      notify?.({
        variant: 'error',
        title: 'Gagal mengubah status leaderboard',
        message:
          error instanceof Error && error.message ? error.message : 'Coba beberapa saat lagi.',
      });
      throw error;
    }
  };

  const publishDialog =
    confirmPublish === 'show'
      ? {
          variant: 'primary',
          title: 'Publikasikan leaderboard?',
          description: (
            <>
              Peringkat dan rekap hasil <strong>{counts.all} peserta</strong> (nama tim/anggota, asal
              instansi, dan skor final) akan langsung dapat dilihat siapa saja di halaman publik.
            </>
          ),
          detail: 'Pastikan seluruh penilaian sudah final sebelum mempublikasikan leaderboard.',
          confirmLabel: 'Ya, Publikasikan',
          busyLabel: 'Mempublikasikan...',
          icon: <Eye size={22} strokeWidth={2.1} />,
          onConfirm: async () => {
            await handlePublishChange(true);
          },
        }
      : confirmPublish === 'hide'
        ? {
            variant: 'danger',
            title: 'Sembunyikan leaderboard dari publik?',
            description: (
              <>
                Peringkat dan rekap hasil peserta akan disembunyikan dari halaman publik. Data tetap
                aman dan tetap terlihat di dashboard admin.
              </>
            ),
            detail: 'Leaderboard dapat dipublikasikan kembali kapan saja dari panel ini.',
            confirmLabel: 'Ya, Sembunyikan',
            busyLabel: 'Menyembunyikan...',
            icon: <EyeOff size={22} strokeWidth={2.1} />,
            onConfirm: async () => {
              await handlePublishChange(false);
            },
          }
        : null;

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <p className="adm-eyebrow">
            <Trophy size={13} strokeWidth={2.4} aria-hidden="true" />
            Leaderboard PADECO 2026
          </p>
          <h1 className="adm-page-title">Leaderboard &amp; rekap hasil peserta</h1>
          <p className="adm-page-sub">
            Peringkat berdasarkan skor tertinggi dengan tie-breaker deterministik (skor Demonstrasi
            Live &amp; Eksekusi Agen AI, lalu waktu submit paling awal). Utamakan peserta berstatus{' '}
            <strong>Final Selesai</strong> untuk peringkat akhir; peserta yang belum lengkap tetap
            terlihat dengan badge statusnya.
          </p>
        </div>
      </div>

      <section
        className={`adm-lb-publish ${leaderboardPublished ? 'is-published' : 'is-hidden'}${
          isComplete && !leaderboardPublished ? ' is-ready' : ''
        }`}
        aria-labelledby="adm-lb-publish-title"
      >
        <div className="adm-lb-publish-main">
          <span className="adm-lb-publish-icon" aria-hidden="true">
            {leaderboardPublished ? (
              <Eye size={21} strokeWidth={2.1} />
            ) : (
              <EyeOff size={21} strokeWidth={2.1} />
            )}
          </span>
          <div className="adm-lb-publish-text">
            <p className="adm-lb-publish-eyebrow">Publikasi Leaderboard</p>
            <h2 id="adm-lb-publish-title" className="adm-lb-publish-title">
              {leaderboardPublished
                ? 'Leaderboard ditampilkan ke publik'
                : 'Leaderboard disembunyikan dari publik'}
            </h2>
            <p className="adm-lb-publish-status">
              Status:
              <span className={`adm-lb-badge ${leaderboardPublished ? 'is-published' : 'is-hidden'}`}>
                {isSettingsLoading
                  ? 'Memuat status...'
                  : leaderboardPublished
                    ? 'Dipublikasikan'
                    : 'Belum dipublikasikan (default)'}
              </span>
            </p>
            <p className="adm-lb-publish-desc">
              {leaderboardPublished
                ? 'Peringkat & rekap hasil peserta saat ini dapat dilihat publik.'
                : 'Peringkat tidak dikirim ke endpoint publik sampai Anda mempublikasikannya.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`adm-btn ${leaderboardPublished ? 'adm-btn-secondary' : 'adm-btn-primary'}`}
          onClick={() => setConfirmPublish(leaderboardPublished ? 'hide' : 'show')}
          disabled={isSettingsLoading}
        >
          {leaderboardPublished ? (
            <EyeOff size={15} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Eye size={15} strokeWidth={2.4} aria-hidden="true" />
          )}
          <span>{leaderboardPublished ? 'Sembunyikan dari Publik' : 'Publikasikan Leaderboard'}</span>
        </button>
      </section>

      {isComplete && (
        <div className="adm-lb-highlight" role="note">
          <span className="adm-lb-highlight-icon" aria-hidden="true">
            <Crown size={18} strokeWidth={2.2} />
          </span>
          <p>
            <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />
            <strong>Penilaian selesai.</strong> Seluruh {counts.all} peserta sudah memiliki skor final
            Sesi 2. Leaderboard siap dipublikasikan ke publik.
          </p>
        </div>
      )}

      {publishDialog && (
        <ConfirmDialog
          {...publishDialog}
          onCancel={() => setConfirmPublish(null)}
        />
      )}

      <section
        ref={managerRef}
        className="adm-card adm-manager adm-lb-manager"
        aria-label="Rekap hasil seluruh peserta"
      >
        <div className="adm-manager-top">
          <div className="adm-lb-controls">
            <div className="adm-tabs" role="group" aria-label="Mode peringkat">
              {LEADERBOARD_MODE_TABS.map((tab) => {
                const isActive = mode === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    className={`adm-tab ${isActive ? 'is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => handleModeChange(tab.value)}
                  >
                    <Trophy size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="adm-lb-export">
              <button
                type="button"
                className="adm-btn adm-btn-secondary adm-btn-sm"
                onClick={handleExportCsv}
                disabled={entries.length === 0}
              >
                <FileSpreadsheet size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-secondary adm-btn-sm"
                onClick={handleExportJson}
                disabled={entries.length === 0}
              >
                <FileJson size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </div>
          </div>

          <div className="adm-tabs" role="group" aria-label="Filter status penilaian">
            {LEADERBOARD_STATUS_TABS.map((tab) => {
              const isActive = status === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  className={`adm-tab ${isActive ? 'is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => handleStatusChange(tab.value)}
                >
                  <span>{tab.label}</span>
                  <span className="adm-tab-count">{padTwo(counts[tab.value] ?? 0)}</span>
                </button>
              );
            })}
          </div>

          <div className="adm-manager-tools">
            <div className="adm-search">
              <Search size={17} strokeWidth={2.2} className="adm-search-icon" aria-hidden="true" />
              <input
                ref={searchInputRef}
                id="adm-lb-search"
                type="search"
                value={query}
                onChange={handleQueryChange}
                placeholder="Cari nama tim, anggota, atau asal instansi..."
                aria-label="Cari peserta leaderboard berdasarkan nama atau asal instansi"
                autoComplete="off"
                enterKeyHint="search"
              />
              {query && (
                <button
                  type="button"
                  className="adm-search-clear"
                  onClick={clearSearch}
                  aria-label="Hapus pencarian"
                >
                  <X size={15} strokeWidth={2.6} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {!isLoading && !loadError && (
            <div className="adm-manager-meta">
              <p aria-live="polite">
                {filtered.length === 0 ? (
                  'Tidak ada peserta yang cocok dengan filter saat ini.'
                ) : (
                  <>
                    Menampilkan{' '}
                    <strong>
                      {startIndex + 1}&ndash;{Math.min(startIndex + PAGE_SIZE, filtered.length)}
                    </strong>{' '}
                    dari <strong>{filtered.length}</strong> peserta &middot; peringkat {modeLabel}
                    {query.trim() ? (
                      <>
                        {' '}
                        untuk <strong>&ldquo;{query.trim()}&rdquo;</strong>
                      </>
                    ) : null}
                  </>
                )}
              </p>
              {hasActiveFilters && (
                <button type="button" className="adm-link-btn" onClick={resetFilters}>
                  <RotateCcw size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Reset filter</span>
                </button>
              )}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="adm-loading" role="status">
            <span className="adm-spinner" aria-hidden="true" />
            <span>Memuat leaderboard...</span>
          </div>
        ) : loadError ? (
          <div className="adm-empty" role="alert">
            <span className="adm-empty-icon" aria-hidden="true">
              <RefreshCw size={24} strokeWidth={2} />
            </span>
            <h2>Gagal memuat leaderboard</h2>
            <p>{loadError}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty">
            <span className="adm-empty-icon" aria-hidden="true">
              {entries.length > 0 ? (
                <SearchX size={25} strokeWidth={2} />
              ) : (
                <Inbox size={25} strokeWidth={2} />
              )}
            </span>
            <h2>{entries.length > 0 ? 'Peserta tidak ditemukan' : 'Belum ada peserta'}</h2>
            <p>
              {entries.length > 0
                ? `Tidak ada peserta yang cocok dengan filter saat ini${
                    query.trim() ? ` untuk “${query.trim()}”` : ''
                  }. Coba kata kunci lain atau reset filter.`
                : 'Leaderboard akan terisi setelah karya peserta masuk dan dinilai oleh juri.'}
            </p>
            {entries.length > 0 && (
              <button
                type="button"
                className="adm-btn adm-btn-primary adm-btn-sm"
                onClick={resetFilters}
              >
                <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Reset filter</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {showPodium && (
              <div className="adm-lb-top5">
                <h2 className="adm-lb-top5-title">
                  <Crown size={15} strokeWidth={2.3} aria-hidden="true" />
                  Top 5 &mdash; Peringkat {modeLabel}
                </h2>
                <ol className="adm-lb-podium">
                  {topEntries.map((entry) => (
                    <PodiumCard key={entry.submissionId} entry={entry} mode={mode} />
                  ))}
                </ol>
              </div>
            )}

            <div className="adm-lb-table-wrap">
              <table className="adm-lb-table">
                <caption className="sr-only">
                  Rekap peringkat seluruh peserta PADECO 2026 beserta skor Sesi 1 (Kurasi), skor Final
                  Sesi 2, dan status penilaian
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Peringkat</th>
                    <th scope="col">Nama Tim / Peserta</th>
                    <th scope="col">Asal Sekolah / Instansi</th>
                    <th scope="col">Skor Sesi 1 (Kurasi)</th>
                    <th scope="col">Skor Final (Sesi 2)</th>
                    <th scope="col">Status Penilaian</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((entry) => {
                    const lead = entry.leadName || entry.members?.[0] || 'Tanpa nama';
                    return (
                      <tr key={entry.submissionId} className="adm-row">
                        <td>
                          <RankBadge rank={entry.rank} />
                        </td>
                        <td>
                          <span className="adm-lb-name" title={entry.members?.join(', ')}>
                            {lead}
                          </span>
                          {entry.members?.length > 1 && (
                            <span className="adm-lb-name-sub">
                              +{entry.members.length - 1} anggota
                            </span>
                          )}
                        </td>
                        <td>
                          <span className="adm-cell-inst" title={entry.institution}>
                            {entry.institution || '—'}
                          </span>
                        </td>
                        <td className="adm-lb-score-cell">
                          <ScoreCell score={entry.session1Score} hint="Belum dinilai" />
                        </td>
                        <td className="adm-lb-score-cell">
                          <ScoreCell score={entry.finalScore} hint="Belum final" />
                        </td>
                        <td>
                          <div className="adm-stack-badges">
                            <StatusBadge status={entry.status} />
                            {entry.isDisqualified && (
                              <DisqualificationBadge reason={entry.disqualifiedReason} />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="adm-lb-cards">
              {pageItems.map((entry) => {
                const lead = entry.leadName || entry.members?.[0] || 'Tanpa nama';
                return (
                  <li key={entry.submissionId} className="adm-card-item adm-lb-card">
                    <div className="adm-lb-card-head">
                      <RankBadge rank={entry.rank} />
                      <div className="adm-lb-card-info">
                        <p className="adm-lb-name" title={entry.members?.join(', ')}>
                          {lead}
                        </p>
                        <p className="adm-card-line">
                          <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span className="adm-meta-truncate" title={entry.institution}>
                            {entry.institution || '—'}
                          </span>
                        </p>
                        <div className="adm-card-badges">
                          <StatusBadge status={entry.status} />
                          {entry.isDisqualified && (
                            <DisqualificationBadge reason={entry.disqualifiedReason} />
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="adm-lb-card-metrics">
                      <div className="adm-score-metric">
                        <p className="adm-score-metric-label">Skor Sesi 1 (Kurasi)</p>
                        <p className="adm-score-metric-value">
                          {entry.session1Score !== null ? (
                            <>
                              {formatAverageScore(entry.session1Score)}
                              <span>/ 100</span>
                            </>
                          ) : (
                            <span className="adm-score-dash">&mdash;</span>
                          )}
                        </p>
                      </div>
                      <div className="adm-score-metric">
                        <p className="adm-score-metric-label">Skor Final (Sesi 2)</p>
                        <p className="adm-score-metric-value">
                          {entry.finalScore !== null ? (
                            <>
                              {formatAverageScore(entry.finalScore)}
                              <span>/ 100</span>
                            </>
                          ) : (
                            <span className="adm-score-dash">&mdash;</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="adm-pagination">
              <p className="adm-pagination-info">
                Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong> &middot;{' '}
                {filtered.length} peserta
              </p>
              <nav className="adm-pagination-controls" aria-label="Navigasi halaman leaderboard">
                <button
                  type="button"
                  className="adm-page-btn"
                  onClick={() => goToPage(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>

                {pageNumbers.map((pageNumber) =>
                  typeof pageNumber === 'number' ? (
                    <button
                      key={pageNumber}
                      type="button"
                      className={`adm-page-btn ${pageNumber === safePage ? 'is-active' : ''}`}
                      onClick={() => goToPage(pageNumber)}
                      aria-label={`Halaman ${pageNumber}`}
                      aria-current={pageNumber === safePage ? 'page' : undefined}
                    >
                      {pageNumber}
                    </button>
                  ) : (
                    <span key={pageNumber} className="adm-page-ellipsis" aria-hidden="true">
                      &hellip;
                    </span>
                  ),
                )}

                <button
                  type="button"
                  className="adm-page-btn"
                  onClick={() => goToPage(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </nav>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

