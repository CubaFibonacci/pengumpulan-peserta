import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Inbox,
  LibraryBig,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { VideoModal } from '../components/VideoModal';
import { YouTubeThumbnail } from '../components/YouTubeThumbnail';
import { getWibDateStamp, submissionsToCsv } from '../utils/csv';
import { downloadTextFile } from '../utils/download';
import { formatDateId, formatTimeId, padTwo } from '../utils/format';
import { getPageNumbers } from '../utils/pagination';
import {
  filterSubmissions,
  getSourceCounts,
  SORT_OPTIONS,
  sortSubmissions,
  SOURCE_TABS,
} from './submissionFilters';

const PAGE_SIZE = 8;

function SubmissionBadges({ item }) {
  return (
    <span className="adm-badges">
      <span className={`adm-badge ${item.isDemo ? 'is-demo' : 'is-participant'}`}>
        {item.isDemo ? 'Contoh' : 'Peserta'}
      </span>
      {item.isHidden && (
        <span className="adm-badge is-hidden">
          <EyeOff size={11} strokeWidth={2.5} aria-hidden="true" />
          Tersembunyi
        </span>
      )}
    </span>
  );
}

function WorkThumb({ item, onPlay }) {
  return (
    <button
      type="button"
      className="adm-work-thumb"
      onClick={() => onPlay(item)}
      aria-label={`Putar video karya ${item.members.join(', ')}`}
    >
      <YouTubeThumbnail
        key={item.youtubeId}
        videoId={item.youtubeId}
        alt=""
        className="adm-thumb-img"
      />
      <span className="adm-thumb-shade" aria-hidden="true" />
      <span className="adm-thumb-play" aria-hidden="true">
        <Play size={12} fill="currentColor" strokeWidth={0} />
      </span>
    </button>
  );
}

function WorkMeta({ item }) {
  return (
    <>
      <p className="adm-work-name">
        <span className="adm-work-lead" title={item.members[0]}>
          {item.members[0]}
        </span>
      </p>
      <p className="adm-work-sub" title={item.members.join(', ')}>
        {item.members.length} nama
        <span className="adm-dot" aria-hidden="true">
          ·
        </span>
        <span className="adm-mono">{item.youtubeId}</span>
      </p>
    </>
  );
}

/**
 * Halaman manajemen karya: filter sumber, pencarian, pengurutan, pagination,
 * ekspor CSV, serta aksi putar/edit/hapus/sembunyikan/tampilkan.
 */
export function AdminSubmissions({
  submissions,
  isLoading,
  loadError,
  onRetry,
  onAdd,
  onEdit,
  onDelete,
  onHideDemo,
  onRestoreDemo,
  onNotify,
}) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [activeVideo, setActiveVideo] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pending, setPending] = useState(null);

  const searchInputRef = useRef(null);
  const managerRef = useRef(null);

  const openVideo = useCallback((item) => setActiveVideo(item), []);
  const closeVideo = useCallback(() => setActiveVideo(null), []);

  const counts = useMemo(() => getSourceCounts(submissions), [submissions]);
  const filtered = useMemo(
    () => filterSubmissions(submissions, { query, source }),
    [submissions, query, source],
  );
  const sorted = useMemo(() => sortSubmissions(filtered, sortBy), [filtered, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = useMemo(
    () => sorted.slice(startIndex, startIndex + PAGE_SIZE),
    [sorted, startIndex],
  );
  const pageNumbers = useMemo(() => getPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const hasActiveFilters = query.trim() !== '' || source !== 'all' || sortBy !== 'newest';

  const handleQueryChange = (event) => {
    setQuery(event.target.value);
    setPage(1);
  };

  const handleSourceChange = (nextSource) => {
    setSource(nextSource);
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
    setSource('all');
    setSortBy('newest');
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
    if (sorted.length === 0) return;

    const filename = `padeco-2026-karya-${getWibDateStamp()}.csv`;
    downloadTextFile(filename, submissionsToCsv(sorted), 'text/csv;charset=utf-8');
    onNotify({
      title: 'CSV berhasil diunduh',
      message: `${sorted.length} karya diekspor ke berkas ${filename}.`,
    });
  };

  const runDemoToggle = async (item, action) => {
    if (pending) return;
    setPending({ id: item.id, action });

    try {
      if (action === 'hide') {
        await onHideDemo(item);
      } else {
        await onRestoreDemo(item);
      }
    } catch {
      // Pesan kesalahan sudah ditampilkan sebagai toast oleh AdminApp.
    } finally {
      setPending(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    // ConfirmDialog menutup sendiri dengan animasi setelah onConfirm selesai,
    // lalu memanggil onCancel (setDeleteTarget(null)).
    await onDelete(deleteTarget);
  };

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <p className="adm-eyebrow">
            <LibraryBig size={13} strokeWidth={2.4} aria-hidden="true" />
            Manajemen Karya
          </p>
          <h1 className="adm-page-title">Kelola karya peserta</h1>
          <p className="adm-page-sub">
            Cari, periksa, dan rapikan karya yang tampil di galeri publik. Karya contoh dapat
            disembunyikan sementara, sedangkan kiriman peserta bisa diedit atau dihapus permanen.
          </p>
        </div>

        <div className="adm-page-actions">
          <button
            type="button"
            className="adm-btn adm-btn-secondary"
            onClick={handleExportCsv}
            disabled={isLoading || Boolean(loadError) || sorted.length === 0}
            title="Ekspor hasil filter saat ini ke berkas CSV"
          >
            <Download size={15} strokeWidth={2.3} aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={onAdd}>
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            <span>Tambah Karya</span>
          </button>
        </div>
      </div>

      <section ref={managerRef} className="adm-card adm-manager" aria-label="Daftar karya">
        <div className="adm-manager-top">
          <div className="adm-tabs" role="group" aria-label="Filter sumber karya">
            {SOURCE_TABS.map((tab) => {
              const isActive = source === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  className={`adm-tab ${isActive ? 'is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => handleSourceChange(tab.value)}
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
                id="adm-search"
                type="search"
                value={query}
                onChange={handleQueryChange}
                placeholder="Cari nama, institusi, atau ID video..."
                aria-label="Cari karya berdasarkan nama, institusi, atau ID video"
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
              <label htmlFor="adm-sort" className="sr-only">
                Urutkan karya
              </label>
              <select id="adm-sort" value={sortBy} onChange={handleSortChange}>
                {SORT_OPTIONS.map((option) => (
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
            <span>Memuat daftar karya...</span>
          </div>
        ) : loadError ? (
          <div className="adm-empty" role="alert">
            <span className="adm-empty-icon" aria-hidden="true">
              <RefreshCw size={24} strokeWidth={2} />
            </span>
            <h2>Gagal memuat daftar karya</h2>
            <p>{loadError}</p>
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={onRetry}>
              <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Coba lagi</span>
            </button>
          </div>
        ) : sorted.length === 0 ? (
          <div className="adm-empty">
            <span className="adm-empty-icon" aria-hidden="true">
              {query.trim() ? <SearchX size={25} strokeWidth={2} /> : <Inbox size={25} strokeWidth={2} />}
            </span>
            <h2>
              {query.trim()
                ? 'Karya tidak ditemukan'
                : source === 'hidden'
                  ? 'Tidak ada karya yang disembunyikan'
                  : source === 'participants'
                    ? 'Belum ada karya peserta'
                    : 'Belum ada karya di galeri'}
            </h2>
            <p>
              {query.trim()
                ? `Tidak ada karya yang cocok dengan “${query.trim()}” pada filter ini. Coba kata kunci lain atau reset filter.`
                : source === 'hidden'
                  ? 'Semua karya contoh sedang tampil di galeri publik. Sembunyikan salah satu bila ingin menyembunyikannya dari publik.'
                  : source === 'participants'
                    ? 'Karya yang dikirim lewat formulir publik akan muncul di sini. Anda juga bisa menambahkannya secara manual.'
                    : 'Tambahkan karya pertama untuk mulai mengisi galeri publik PADECO 2026.'}
            </p>
            {hasActiveFilters ? (
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={resetFilters}>
                <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Reset filter</span>
              </button>
            ) : (
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={onAdd}>
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                <span>Tambah Karya</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Tampilan tabel (layar lebar) */}
            <div className="adm-table-wrap">
              <table className="adm-table">
                <caption className="sr-only">
                  Daftar karya PADECO 2026 beserta institusi, tanggal unggah, sumber, dan aksi
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Karya</th>
                    <th scope="col">Asal Instansi</th>
                    <th scope="col">Tanggal Unggah</th>
                    <th scope="col">Sumber</th>
                    <th scope="col" className="adm-th-actions">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => {
                    const isPending = pending?.id === item.id;
                    const lead = item.members[0];

                    return (
                      <tr key={item.id} className={`adm-row ${item.isHidden ? 'is-hidden-row' : ''}`}>
                        <td>
                          <div className="adm-work">
                            <WorkThumb item={item} onPlay={openVideo} />
                            <div className="adm-work-info">
                              <WorkMeta item={item} />
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="adm-cell-inst" title={item.institution}>
                            {item.institution}
                          </span>
                        </td>
                        <td>
                          <span className="adm-date-main">{formatDateId(item.createdAt)}</span>
                          <span className="adm-date-time">{formatTimeId(item.createdAt)}</span>
                        </td>
                        <td>
                          <SubmissionBadges item={item} />
                        </td>
                        <td>
                          <div className="adm-actions">
                            <button
                              type="button"
                              className="adm-icon-btn"
                              onClick={() => openVideo(item)}
                              title="Putar video"
                              aria-label={`Putar video karya ${lead}`}
                            >
                              <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                            </button>

                            {!item.isDemo && (
                              <>
                                <button
                                  type="button"
                                  className="adm-icon-btn"
                                  onClick={() => onEdit(item)}
                                  title="Edit karya"
                                  aria-label={`Edit karya ${lead}`}
                                >
                                  <Pencil size={15} strokeWidth={2.1} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="adm-icon-btn is-danger"
                                  onClick={() => setDeleteTarget(item)}
                                  title="Hapus karya"
                                  aria-label={`Hapus karya ${lead}`}
                                >
                                  <Trash2 size={15} strokeWidth={2.1} aria-hidden="true" />
                                </button>
                              </>
                            )}

                            {item.isDemo && !item.isHidden && (
                              <button
                                type="button"
                                className="adm-icon-btn"
                                onClick={() => runDemoToggle(item, 'hide')}
                                disabled={isPending}
                                title="Sembunyikan dari galeri publik"
                                aria-label={`Sembunyikan karya contoh ${lead}`}
                              >
                                {isPending && pending?.action === 'hide' ? (
                                  <span className="adm-spinner adm-spinner-sm" aria-hidden="true" />
                                ) : (
                                  <EyeOff size={15} strokeWidth={2.1} aria-hidden="true" />
                                )}
                              </button>
                            )}

                            {item.isDemo && item.isHidden && (
                              <button
                                type="button"
                                className="adm-icon-btn is-restore"
                                onClick={() => runDemoToggle(item, 'restore')}
                                disabled={isPending}
                                title="Tampilkan kembali di galeri publik"
                                aria-label={`Tampilkan kembali karya contoh ${lead}`}
                              >
                                {isPending && pending?.action === 'restore' ? (
                                  <span className="adm-spinner adm-spinner-sm" aria-hidden="true" />
                                ) : (
                                  <Eye size={15} strokeWidth={2.1} aria-hidden="true" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tampilan kartu (layar sempit) */}
            <ul className="adm-cards">
              {pageItems.map((item) => {
                const isPending = pending?.id === item.id;
                const lead = item.members[0];

                return (
                  <li key={item.id} className={`adm-card-item ${item.isHidden ? 'is-hidden-row' : ''}`}>
                    <div className="adm-card-top">
                      <WorkThumb item={item} onPlay={openVideo} />
                      <div className="adm-card-info">
                        <WorkMeta item={item} />
                        <p className="adm-card-line">
                          <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span className="adm-meta-truncate" title={item.institution}>
                            {item.institution}
                          </span>
                        </p>
                        <p className="adm-card-line">
                          <CalendarDays size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span>
                            {formatDateId(item.createdAt)} · {formatTimeId(item.createdAt)}
                          </span>
                        </p>
                        <div className="adm-card-badges">
                          <SubmissionBadges item={item} />
                        </div>
                      </div>
                    </div>

                    <div className="adm-card-actions">
                      <button
                        type="button"
                        className="adm-btn adm-btn-secondary adm-btn-sm"
                        onClick={() => openVideo(item)}
                      >
                        <Play size={13} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                        <span>Tonton</span>
                      </button>

                      {!item.isDemo && (
                        <>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary adm-btn-sm"
                            onClick={() => onEdit(item)}
                          >
                            <Pencil size={13} strokeWidth={2.2} aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-danger-outline adm-btn-sm"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 size={13} strokeWidth={2.2} aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </>
                      )}

                      {item.isDemo && !item.isHidden && (
                        <button
                          type="button"
                          className="adm-btn adm-btn-secondary adm-btn-sm"
                          onClick={() => runDemoToggle(item, 'hide')}
                          disabled={isPending}
                        >
                          {isPending && pending?.action === 'hide' ? (
                            <span className="adm-spinner adm-spinner-sm" aria-hidden="true" />
                          ) : (
                            <EyeOff size={13} strokeWidth={2.2} aria-hidden="true" />
                          )}
                          <span>Sembunyikan</span>
                        </button>
                      )}

                      {item.isDemo && item.isHidden && (
                        <button
                          type="button"
                          className="adm-btn adm-btn-primary adm-btn-sm"
                          onClick={() => runDemoToggle(item, 'restore')}
                          disabled={isPending}
                        >
                          {isPending && pending?.action === 'restore' ? (
                            <span className="adm-spinner adm-spinner-sm" aria-hidden="true" />
                          ) : (
                            <Eye size={13} strokeWidth={2.2} aria-hidden="true" />
                          )}
                          <span>Tampilkan</span>
                        </button>
                      )}
                    </div>
                    <span className="sr-only">Karya oleh {lead}</span>
                  </li>
                );
              })}
            </ul>

            <div className="adm-pagination">
              <p className="adm-pagination-info">
                Halaman <strong>{safePage}</strong> dari <strong>{totalPages}</strong> ·{' '}
                {sorted.length} karya
              </p>
              <nav className="adm-pagination-controls" aria-label="Navigasi halaman daftar karya">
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

      {activeVideo && <VideoModal submission={activeVideo} onClose={closeVideo} />}

      {deleteTarget && (
        <ConfirmDialog
          title="Hapus karya ini secara permanen?"
          description={
            <>
              Karya <strong>{deleteTarget.members[0]}</strong> dari{' '}
              <strong>{deleteTarget.institution}</strong> akan dihapus dari galeri publik di
              browser ini.
            </>
          }
          detail={`${deleteTarget.members.length} nama · ${deleteTarget.youtubeUrl}`}
          confirmLabel="Hapus Karya"
          busyLabel="Menghapus..."
          icon={<Trash2 size={22} strokeWidth={2.1} />}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
