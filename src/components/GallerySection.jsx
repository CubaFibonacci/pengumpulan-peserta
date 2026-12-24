import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  EyeOff,
  Info,
  LayoutGrid,
  List,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { SubmissionCard } from './SubmissionCard';
import { normalizeSearchText, padTwo } from '../utils/format';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Terbaru' },
  { value: 'oldest', label: 'Terlama' },
  { value: 'name-az', label: 'Nama A–Z' },
];

const SKELETON_ITEMS = [0, 1, 2, 3, 4, 5];

/**
 * Galeri karya publik: pencarian, pengurutan, tampilan kartu/daftar,
 * dan state kosong/error. Klik kartu (pratinjau, nama, atau tombol Detail)
 * memanggil `onOpenParticipant` untuk membuka modal detail peserta di App.
 *
 * Komponen ini di-remount oleh App (lewat prop `key`) ketika pengguna menekan
 * "Lihat karya" pada toast, sehingga filter kembali bersih dan karya baru disorot.
 */
export function GallerySection({
  submissions,
  scoresById = {},
  isLoading,
  loadError,
  onRetry,
  onOpenParticipant,
  initialHighlightId = null,
  galleryPublished = false,
}) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [highlightId, setHighlightId] = useState(initialHighlightId);
  const searchInputRef = useRef(null);

  // Gulir ke kartu yang baru dikirim lalu hilangkan sorotannya.
  useEffect(() => {
    if (!highlightId) return undefined;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const safeId =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(highlightId)
        : highlightId;

    const scrollTimer = window.setTimeout(() => {
      const card = document.querySelector(`[data-submission-id="${safeId}"]`);
      card?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }, 180);

    const clearTimer = window.setTimeout(() => setHighlightId(null), 5000);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightId]);

  const list = useMemo(
    () => (Array.isArray(submissions) ? submissions.filter(Boolean) : []),
    [submissions],
  );
  const safeScoresById = scoresById && typeof scoresById === 'object' ? scoresById : {};

  const normalizedQuery = normalizeSearchText(query);

  const institutionCount = useMemo(
    () =>
      new Set(list.map((item) => normalizeSearchText(item?.institution)).filter(Boolean)).size,
    [list],
  );

  const visibleSubmissions = useMemo(() => {
    const filtered = normalizedQuery
      ? list.filter((item) =>
          normalizeSearchText(
            [
              ...(Array.isArray(item?.members) ? item.members : []),
              item?.institution ?? '',
            ].join(' '),
          ).includes(normalizedQuery),
        )
      : list;

    const sorted = [...filtered];

    if (sortBy === 'oldest') {
      sorted.sort((a, b) => new Date(a?.createdAt).getTime() - new Date(b?.createdAt).getTime());
    } else if (sortBy === 'name-az') {
      sorted.sort((a, b) =>
        (Array.isArray(a?.members) ? a.members : [])
          .join(' ')
          .localeCompare((Array.isArray(b?.members) ? b.members : []).join(' '), 'id-ID', {
            sensitivity: 'base',
          }),
      );
    } else {
      sorted.sort((a, b) => new Date(b?.createdAt).getTime() - new Date(a?.createdAt).getTime());
    }

    return sorted;
  }, [list, normalizedQuery, sortBy]);

  const isFiltered = query.trim().length > 0 || sortBy !== 'newest';

  const resetFilters = () => {
    setQuery('');
    setSortBy('newest');
    searchInputRef.current?.focus();
  };

  const clearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus();
  };

  return (
    <section id="galeri" className="gallery-section" aria-labelledby="gallery-title">
      <div className="container-wide relative">
        <div className="gallery-head" data-reveal>
          <div className="max-w-[700px]">
            <p className="eyebrow">
              <LayoutGrid size={13} strokeWidth={2.4} aria-hidden="true" />
              Galeri Karya Peserta
            </p>
            <h2 id="gallery-title" className="section-title">
              Jelajahi karya, temukan inspirasi.
            </h2>
            <p className="section-lead mt-4 max-w-[560px]">
              {galleryPublished
                ? 'Semua karya yang sudah dikumpulkan tampil di sini. Cari berdasarkan nama anggota, tim, atau asal sekolah dan instansi.'
                : 'Hasil karya peserta akan ditampilkan ke publik setelah proses penilaian selesai.'}
            </p>
          </div>

          {galleryPublished && (
            <div className="gallery-summary">
              <span className="gallery-summary-icon" aria-hidden="true">
                <LayoutGrid size={19} strokeWidth={2.2} />
              </span>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-muted">
                  Galeri publik
                </p>
                <p className="mt-0.5 text-[15px] font-extrabold text-navy-950">
                  {padTwo(list.length)} karya · {padTwo(institutionCount)} institusi
                </p>
              </div>
            </div>
          )}
        </div>

        {!galleryPublished && !isLoading && !loadError ? (
          <div className="empty-state gallery-hidden-notice mt-7" role="status">
            <span className="empty-icon" aria-hidden="true">
              <EyeOff size={26} strokeWidth={2} />
            </span>
            <h3>Galeri Karya Sedang Disembunyikan</h3>
            <p>
              Hasil karya peserta akan ditampilkan ke publik setelah proses penilaian selesai.
            </p>
          </div>
        ) : (
          <>
        {/* Toolbar pencarian & pengurutan */}
        <div className="gallery-toolbar" data-reveal style={{ '--reveal-delay': '80ms' }}>
          <div className="gallery-search">
            <Search
              size={18}
              strokeWidth={2.2}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-navy-700/60"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="gallery-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, tim, atau sekolah..."
              aria-label="Cari karya berdasarkan nama anggota atau asal sekolah"
              autoComplete="off"
              enterKeyHint="search"
            />
            {query && (
              <button
                type="button"
                className="gallery-search-clear"
                onClick={clearSearch}
                aria-label="Hapus pencarian"
              >
                <X size={15} strokeWidth={2.6} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="gallery-sort min-w-0 flex-1 sm:w-[170px] sm:flex-none">
              <ArrowUpDown
                size={15}
                strokeWidth={2.2}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-700/65"
                aria-hidden="true"
              />
              <label htmlFor="gallery-sort" className="sr-only">
                Urutkan karya
              </label>
              <select
                id="gallery-sort"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                strokeWidth={2.2}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-navy-700/65"
                aria-hidden="true"
              />
            </div>

            <div className="view-toggle" role="group" aria-label="Mode tampilan galeri">
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                title="Tampilan kartu"
              >
                <LayoutGrid size={17} strokeWidth={2.2} aria-hidden="true" />
                <span className="sr-only">Tampilan kartu</span>
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                title="Tampilan daftar"
              >
                <List size={18} strokeWidth={2.2} aria-hidden="true" />
                <span className="sr-only">Tampilan daftar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Ringkasan hasil */}
        {!isLoading && !loadError && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[13px] font-semibold text-muted">
            <p aria-live="polite">
              Menampilkan{' '}
              <span className="font-extrabold text-navy-950">{visibleSubmissions.length}</span> dari{' '}
              <span className="font-extrabold text-navy-950">{list.length}</span> karya
              {normalizedQuery ? (
                <>
                  {' '}
                  untuk{' '}
                  <span className="font-extrabold text-navy-950">“{query.trim()}”</span>
                </>
              ) : null}
            </p>

            {isFiltered && (
              <button type="button" className="gallery-reset" onClick={resetFilters}>
                <RotateCcw size={13} strokeWidth={2.4} aria-hidden="true" />
                <span>Reset filter</span>
              </button>
            )}
          </div>
        )}

        {/* Konten galeri */}
        {isLoading ? (
          <div
            className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            aria-busy="true"
            aria-label="Memuat daftar karya"
          >
            {SKELETON_ITEMS.map((item) => (
              <div
                key={item}
                className="overflow-hidden rounded-[28px] border border-navy-900/8 bg-white shadow-soft"
              >
                <div className="aspect-video animate-pulse bg-navy-900/8" />
                <div className="space-y-4 p-5">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-navy-900/10" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-navy-900/10" />
                      <div className="h-3 w-1/2 animate-pulse rounded-full bg-navy-900/8" />
                    </div>
                  </div>
                  <div className="h-10 w-full animate-pulse rounded-2xl bg-cream" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state mt-7" role="alert">
            <span className="empty-icon" aria-hidden="true">
              <RefreshCw size={26} strokeWidth={2} />
            </span>
            <h3>Gagal memuat karya</h3>
            <p>{loadError}</p>
            <button type="button" className="btn btn-primary btn-compact mt-2" onClick={onRetry}>
              <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Coba lagi</span>
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="empty-state mt-7">
            <span className="empty-icon" aria-hidden="true">
              <LayoutGrid size={26} strokeWidth={2} />
            </span>
            <h3>Belum ada karya yang dikumpulkan</h3>
            <p>Jadilah yang pertama mengirim karya dan tampilkan di galeri publik PADECO 2026.</p>
            <a href="#kumpulkan" className="btn btn-primary btn-compact mt-2">
              <span>Kumpulkan Karya</span>
            </a>
          </div>
        ) : visibleSubmissions.length === 0 ? (
          <div className="empty-state mt-7">
            <span className="empty-icon" aria-hidden="true">
              <SearchX size={26} strokeWidth={2} />
            </span>
            <h3>Karya tidak ditemukan</h3>
            <p>
              Belum ada karya yang cocok dengan{' '}
              <span className="font-bold text-navy-900">“{query.trim()}”</span>. Coba kata kunci
              lain atau reset pencarian.
            </p>
            <button type="button" className="btn btn-primary btn-compact mt-2" onClick={resetFilters}>
              <RotateCcw size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>Reset pencarian</span>
            </button>
          </div>
        ) : (
          <div
            className={
              viewMode === 'grid'
                ? 'mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3'
                : 'mt-7 flex flex-col gap-5'
            }
          >
            {visibleSubmissions.map((submission) => (
              <SubmissionCard
                key={submission.id}
                submission={submission}
                score={safeScoresById[submission.id] ?? null}
                viewMode={viewMode}
                onOpen={onOpenParticipant}
                highlighted={highlightId === submission.id}
              />
            ))}
          </div>
        )}

        {!isLoading && !loadError && visibleSubmissions.length > 0 && (
          <div className="mt-8 flex justify-center">
            <p className="gallery-note">
              <Info size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-navy-700" aria-hidden="true" />
              <span>
                Karya baru yang kamu kirim tersimpan di server dan langsung tampil di galeri.
              </span>
            </p>
          </div>
        )}
          </>
        )}
      </div>
    </section>
  );
}
