import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileVideo2,
  Gauge,
  GitBranch,
  Globe,
  Inbox,
  PenLine,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  SquarePen,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { YouTubeIcon } from '../components/BrandIcons';
import { YouTubeThumbnail } from '../components/YouTubeThumbnail';
import { DisqualificationBadge } from './DisqualificationBadge';
import { padTwo } from '../utils/format';
import { getPageNumbers } from '../utils/pagination';
import { formatAverageScore, formatScoreNumber, getScoreStatusLabel } from '../utils/scoring';
import {
  buildScoringRows,
  computeScoringStats,
  filterScoringRows,
  getScoringStatusCounts,
  SCORING_SORT_OPTIONS,
  SCORING_STATUS_TABS,
  sortScoringRows,
} from './scoringFilters';

const PAGE_SIZE = 8;

function ScoreStatusBadge({ status }) {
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

function ScoreRankBadge({ rank }) {
  if (!rank) return null;
  return (
    <span className="adm-score-rank" title={`Peringkat #${rank} sementara`}>
      #{rank}
    </span>
  );
}

function getActionMeta(status) {
  if (status === 'final') {
    return { label: 'Edit Nilai', Icon: SquarePen, isPrimary: false };
  }
  if (status === 'session1') {
    return { label: 'Lanjut Nilai', Icon: ClipboardCheck, isPrimary: true };
  }
  return { label: 'Beri Nilai', Icon: PenLine, isPrimary: true };
}

function ScoreValueCell({ score, summary, emptyHint = 'Belum ada nilai' }) {
  if (score === null || score === undefined) {
    return (
      <div className="adm-score-total is-empty">
        <p className="adm-score-total-main">
          <span className="adm-score-dash">—</span>
        </p>
        <p className="adm-score-total-sub">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="adm-score-total">
      <p className="adm-score-total-main">
        <strong>{formatAverageScore(score)}</strong>
        <span>/ 100</span>
      </p>
      <p className="adm-score-total-sub">
        {summary
          ? `Total ${formatScoreNumber(summary.weighted)}/${summary.maxWeight}`
          : 'Skala 0–100'}
      </p>
    </div>
  );
}

/**
 * Tautan repository GitHub & deployment untuk baris tabel penilaian.
 * Karya lama tanpa tautan menampilkan tanda "-".
 */
function ScoreWorkLinks({ item }) {
  const lead = item.members[0];

  if (!item.githubUrl && !item.deploymentUrl) {
    return (
      <span className="adm-link-empty" title="Belum ada tautan yang diisi">
        -
      </span>
    );
  }

  return (
    <div className="adm-links">
      {item.githubUrl && (
        <a
          href={item.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="adm-link-pill"
          title={item.githubUrl}
          aria-label={`Buka repository GitHub karya ${lead} (tab baru)`}
        >
          <GitBranch size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>Repo</span>
        </a>
      )}
      {item.deploymentUrl && (
        <a
          href={item.deploymentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="adm-link-pill"
          title={item.deploymentUrl}
          aria-label={`Buka demo live karya ${lead} (tab baru)`}
        >
          <Globe size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>Live</span>
        </a>
      )}
    </div>
  );
}

/**
 * Halaman penilaian juri: ringkasan status penilaian dua sesi (Sesi 1 Kurasi &
 * Sesi 2 Final), pencarian, filter status, papan peringkat skor final, serta
 * tombol Beri Nilai / Lanjut Nilai / Edit Nilai.
 */
export function AdminScoring({
  submissions,
  scoresById,
  isLoading,
  loadError,
  onRetry,
  onScore,
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [sortBy, setSortBy] = useState('highest');
  const [page, setPage] = useState(1);
  const searchInputRef = useRef(null);
  const managerRef = useRef(null);

  const rows = useMemo(() => buildScoringRows(submissions, scoresById), [submissions, scoresById]);
  const counts = useMemo(() => getScoringStatusCounts(rows), [rows]);
  const stats = useMemo(
    () => computeScoringStats(submissions, scoresById),
    [submissions, scoresById],
  );

  const filtered = useMemo(
    () => filterScoringRows(rows, { query, status }),
    [rows, query, status],
  );
  const sorted = useMemo(() => sortScoringRows(filtered, sortBy), [filtered, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = useMemo(
    () => sorted.slice(startIndex, startIndex + PAGE_SIZE),
    [sorted, startIndex],
  );
  const pageNumbers = useMemo(() => getPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const hasActiveFilters = query.trim() !== '' || status !== 'all' || sortBy !== 'highest';

  const statCards = [
    {
      key: 'total',
      label: 'Total Karya Masuk',
      value: padTwo(stats.totalWorks),
      hint: `${stats.unscoredCount} belum dinilai · ${stats.session1DoneCount} sudah Sesi 1`,
      icon: FileVideo2,
      tone: 'navy',
    },
    {
      key: 'session1',
      label: 'Sesi 1 Selesai',
      value: padTwo(stats.session1DoneCount),
      hint:
        stats.session1DoneCount > 0
          ? `${stats.session1OnlyCount} menunggu Sesi 2 · rata-rata ${
              stats.session1Average === null ? '—' : formatAverageScore(stats.session1Average)
            }`
          : 'Belum ada karya dinilai Sesi 1',
      icon: ClipboardCheck,
      tone: 'amber',
    },
    {
      key: 'final',
      label: 'Final Selesai',
      value: padTwo(stats.finalCount),
      hint:
        stats.totalWorks > 0
          ? `${stats.completionRate}% karya tampil sudah punya nilai final`
          : 'Belum ada karya untuk dinilai',
      icon: Trophy,
      tone: 'green',
    },
    {
      key: 'average',
      label: 'Rata-rata Skor Final',
      value: stats.overallAverage === null ? '—' : formatAverageScore(stats.overallAverage),
      hint: 'Skala 0–100 dari karya dengan Sesi 2',
      icon: Gauge,
      tone: 'blue',
    },
  ];

  const handleQueryChange = (event) => {
    setQuery(event.target.value);
    setPage(1);
  };

  const handleStatusChange = (nextStatus) => {
    setStatus(nextStatus);
    setPage(1);
  };

  const handleSortChange = (event) => {
    setSortBy(event.target.value);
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
    setSortBy('highest');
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

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <p className="adm-eyebrow">
            <ClipboardCheck size={13} strokeWidth={2.4} aria-hidden="true" />
            Penilaian Juri
          </p>
          <h1 className="adm-page-title">Penilaian karya peserta</h1>
          <p className="adm-page-sub">
            Penilaian dua sesi: Sesi 1 (Kurasi) 3 kriteria dengan total bobot 60%, lalu Sesi 2
            (Final) 5 kriteria dengan total bobot 100%. Skor berbobot dihitung otomatis dan skor
            final langsung tampil di halaman detail karya pada galeri publik.
          </p>
        </div>
      </div>

      {/* Ringkasan penilaian */}
      <div className="adm-score-stats" aria-label="Ringkasan penilaian">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.key} className="adm-score-stat">
              <span className={`adm-score-stat-icon is-${card.tone}`} aria-hidden="true">
                <Icon size={17} strokeWidth={2.1} />
              </span>
              <div className="min-w-0">
                <p className="adm-score-stat-value">{card.value}</p>
                <p className="adm-score-stat-label">{card.label}</p>
                <p className="adm-score-stat-hint">{card.hint}</p>
              </div>
            </article>
          );
        })}
      </div>

      <section ref={managerRef} className="adm-card adm-manager" aria-label="Daftar penilaian karya">
        <div className="adm-manager-top">
          <div className="adm-tabs" role="group" aria-label="Filter status penilaian">
            {SCORING_STATUS_TABS.map((tab) => {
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
                  <span className="adm-tab-count">{padTwo(counts[tab.value])}</span>
                </button>
              );
            })}
          </div>

          <div className="adm-manager-tools">
            <div className="adm-search">
              <Search size={17} strokeWidth={2.2} className="adm-search-icon" aria-hidden="true" />
              <input
                ref={searchInputRef}
                id="adm-score-search"
                type="search"
                value={query}
                onChange={handleQueryChange}
                placeholder="Cari nama, institusi, ID video, catatan, atau tautan..."
                aria-label="Cari karya yang akan dinilai berdasarkan nama, institusi, ID video, catatan, atau tautan"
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

            <div className="adm-select">
              <ArrowUpDown size={15} strokeWidth={2.2} className="adm-select-icon" aria-hidden="true" />
              <label htmlFor="adm-score-sort" className="sr-only">
                Urutkan daftar penilaian
              </label>
              <select id="adm-score-sort" value={sortBy} onChange={handleSortChange}>
                {SCORING_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} strokeWidth={2.2} className="adm-select-chevron" aria-hidden="true" />
            </div>
          </div>

          {!isLoading && !loadError && (
            <div className="adm-manager-meta">
              <p aria-live="polite">
                {sorted.length === 0 ? (
                  'Tidak ada karya yang cocok dengan filter saat ini.'
                ) : (
                  <>
                    Menampilkan{' '}
                    <strong>
                      {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, sorted.length)}
                    </strong>{' '}
                    dari <strong>{sorted.length}</strong> karya
                    {query.trim() ? (
                      <>
                        {' '}
                        untuk <strong>“{query.trim()}”</strong>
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
            <span>Memuat daftar penilaian...</span>
          </div>
        ) : loadError ? (
          <div className="adm-empty" role="alert">
            <span className="adm-empty-icon" aria-hidden="true">
              <RefreshCw size={24} strokeWidth={2} />
            </span>
            <h2>Gagal memuat daftar penilaian</h2>
            <p>{loadError}</p>
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={onRetry}>
              <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Coba lagi</span>
            </button>
          </div>
        ) : sorted.length === 0 ? (
          <div className="adm-empty">
            <span className="adm-empty-icon" aria-hidden="true">
              {rows.length > 0 ? (
                <SearchX size={25} strokeWidth={2} />
              ) : (
                <Inbox size={25} strokeWidth={2} />
              )}
            </span>
            <h2>{rows.length > 0 ? 'Karya tidak ditemukan' : 'Belum ada karya untuk dinilai'}</h2>
            <p>
              {rows.length > 0
                ? `Tidak ada karya yang cocok dengan filter saat ini${
                    query.trim() ? ` untuk “${query.trim()}”` : ''
                  }. Coba kata kunci lain atau reset filter.`
                : 'Karya yang tampil di galeri publik akan muncul di sini untuk diberi nilai oleh juri.'}
            </p>
            {rows.length > 0 && (
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={resetFilters}>
                <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Reset filter</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Tampilan tabel (layar lebar) */}
            <div className="adm-score-table-wrap">
              <table className="adm-score-table">
                <caption className="sr-only">
                  Daftar karya peserta PADECO 2026 beserta status penilaian, skor Sesi 1, skor final
                  Sesi 2, dan aksi memberi nilai
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Nama Anggota</th>
                    <th scope="col">Asal Sekolah / Instansi</th>
                    <th scope="col">Link YouTube</th>
                    <th scope="col">Tautan Karya</th>
                    <th scope="col">Status Penilaian</th>
                    <th scope="col">Skor Sesi 1</th>
                    <th scope="col">Skor Final (Sesi 2)</th>
                    <th scope="col" className="adm-score-th-action">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => {
                    const lead = item.members[0];
                    const otherMembers = item.members.slice(1);
                    const action = getActionMeta(item.status);
                    const ActionIcon = action.Icon;

                    return (
                      <tr key={item.id} className="adm-row adm-score-row">
                        <td>
                          <div className="adm-work">
                            <span className="adm-work-thumb adm-score-thumb" aria-hidden="true">
                              <YouTubeThumbnail
                                key={item.youtubeId}
                                videoId={item.youtubeId}
                                alt=""
                                className="adm-thumb-img"
                              />
                            </span>
                            <div className="adm-work-info">
                              <p className="adm-work-name">
                                <ScoreRankBadge rank={item.rank} />
                                <span className="adm-work-lead" title={lead}>
                                  {lead}
                                </span>
                              </p>
                              <p className="adm-work-sub" title={item.members.join(', ')}>
                                <span>
                                  {otherMembers.length > 0
                                    ? `${otherMembers.length} anggota lain`
                                    : 'Karya individu'}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="adm-cell-inst" title={item.institution}>
                            {item.institution}
                          </span>
                        </td>
                        <td>
                          <a
                            href={item.youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="adm-score-yt"
                            aria-label={`Buka video karya ${lead} di YouTube (tab baru)`}
                          >
                            <YouTubeIcon size={15} strokeWidth={2.1} aria-hidden="true" />
                            <span>YouTube</span>
                            <ArrowUpRight size={13} strokeWidth={2.5} aria-hidden="true" />
                          </a>
                        </td>
                        <td>
                          <ScoreWorkLinks item={item} />
                        </td>
                        <td>
                          <div className="adm-stack-badges">
                            <ScoreStatusBadge status={item.status} />
                            {item.isDisqualified && (
                              <DisqualificationBadge reason={item.disqualifiedReason} />
                            )}
                          </div>
                        </td>
                        <td className="adm-score-score-cell">
                          <ScoreValueCell
                            score={item.session1Score}
                            summary={item.session1Summary}
                            emptyHint="Belum dinilai"
                          />
                        </td>
                        <td className="adm-score-score-cell">
                          <ScoreValueCell
                            score={item.finalScore}
                            summary={item.finalSummary}
                            emptyHint="Belum final"
                          />
                        </td>
                        <td>
                          <div className="adm-score-action-cell">
                            <button
                              type="button"
                              className={`adm-btn adm-btn-sm adm-score-action-btn ${
                                action.isPrimary ? 'adm-btn-primary' : 'adm-btn-secondary'
                              }`}
                              onClick={() => onScore(item)}
                              aria-label={`${action.label} karya ${lead}`}
                            >
                              <ActionIcon size={13} strokeWidth={2.3} aria-hidden="true" />
                              <span>{action.label}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tampilan kartu (layar sempit & sedang) */}
            <ul className="adm-score-cards">
              {pageItems.map((item) => {
                const lead = item.members[0];
                const otherMembers = item.members.slice(1);
                const action = getActionMeta(item.status);
                const ActionIcon = action.Icon;

                return (
                  <li key={item.id} className="adm-card-item adm-score-card">
                    <div className="adm-card-top">
                      <span className="adm-work-thumb adm-score-thumb" aria-hidden="true">
                        <YouTubeThumbnail
                          key={item.youtubeId}
                          videoId={item.youtubeId}
                          alt=""
                          className="adm-thumb-img"
                        />
                      </span>
                      <div className="adm-card-info">
                        <p className="adm-work-name">
                          <ScoreRankBadge rank={item.rank} />
                          <span className="adm-work-lead" title={lead}>
                            {lead}
                          </span>
                        </p>
                        <p className="adm-card-line">
                          <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span className="adm-meta-truncate" title={item.institution}>
                            {item.institution}
                          </span>
                        </p>
                        <p className="adm-card-line">
                          <Users size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span className="adm-meta-truncate" title={item.members.join(', ')}>
                            {otherMembers.length > 0
                              ? `${item.members.length} nama · ${otherMembers.join(', ')}`
                              : 'Karya individu'}
                          </span>
                        </p>
                        <div className="adm-card-badges">
                          <ScoreStatusBadge status={item.status} />
                          {item.isDisqualified && (
                            <DisqualificationBadge reason={item.disqualifiedReason} />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="adm-score-card-metrics">
                      <div className="adm-score-metric">
                        <p className="adm-score-metric-label">Skor Sesi 1</p>
                        <p className="adm-score-metric-value">
                          {item.session1Score !== null ? (
                            <>
                              {formatAverageScore(item.session1Score)}
                              <span>/ 100</span>
                            </>
                          ) : (
                            <span className="adm-score-dash">—</span>
                          )}
                        </p>
                      </div>
                      <div className="adm-score-metric">
                        <p className="adm-score-metric-label">Skor Final (Sesi 2)</p>
                        <p className="adm-score-metric-value">
                          {item.finalScore !== null ? (
                            <>
                              {formatAverageScore(item.finalScore)}
                              <span>/ 100</span>
                            </>
                          ) : (
                            <span className="adm-score-dash">—</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="adm-card-actions adm-score-card-actions">
                      <a
                        href={item.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="adm-btn adm-btn-secondary adm-btn-sm"
                        aria-label={`Buka video karya ${lead} di YouTube (tab baru)`}
                      >
                        <YouTubeIcon size={14} strokeWidth={2.1} aria-hidden="true" />
                        <span>YouTube</span>
                        <ArrowUpRight size={13} strokeWidth={2.5} aria-hidden="true" />
                      </a>
                      {item.githubUrl && (
                        <a
                          href={item.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="adm-btn adm-btn-secondary adm-btn-sm"
                          aria-label={`Buka repository GitHub karya ${lead} (tab baru)`}
                        >
                          <GitBranch size={14} strokeWidth={2.2} aria-hidden="true" />
                          <span>Repo</span>
                        </a>
                      )}
                      {item.deploymentUrl && (
                        <a
                          href={item.deploymentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="adm-btn adm-btn-secondary adm-btn-sm"
                          aria-label={`Buka demo live karya ${lead} (tab baru)`}
                        >
                          <Globe size={14} strokeWidth={2.2} aria-hidden="true" />
                          <span>Live</span>
                        </a>
                      )}
                      <button
                        type="button"
                        className={`adm-btn adm-btn-sm adm-score-action-btn ${
                          action.isPrimary ? 'adm-btn-primary' : 'adm-btn-secondary'
                        }`}
                        onClick={() => onScore(item)}
                        aria-label={`${action.label} karya ${lead}`}
                      >
                        <ActionIcon size={13} strokeWidth={2.3} aria-hidden="true" />
                        <span>{action.label}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="adm-pagination">
              <p className="adm-pagination-info">
                Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong> ·{' '}
                {sorted.length} karya
              </p>
              <nav className="adm-pagination-controls" aria-label="Navigasi halaman daftar penilaian">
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
                      …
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
