import { ArrowDown, ArrowUpRight, Building2, FileVideo2, Play, Users } from 'lucide-react';
import { HeroCountdown } from './Countdown';
import { HeroShowcase } from './HeroShowcase';
import { padTwo } from '../utils/format';

export function Hero({ stats, deadlineIso, deadlineLabel, galleryPublished = false }) {
  return (
    <section id="beranda" className="hero-section texture-grain" aria-labelledby="hero-title">
      <div className="hero-glow" aria-hidden="true" />
      <div className="dot-field hero-dots" aria-hidden="true" />

      <div className="container-wide relative">
        <div className="grid items-center gap-12 pb-12 pt-10 sm:pt-14 lg:grid-cols-[1.06fr_0.94fr] lg:gap-6 lg:pb-16 lg:pt-16 xl:gap-10">
          {/* Kolom teks */}
          <div className="relative z-10">
            <p className="eyebrow hero-rise" style={{ '--delay': '0ms' }}>
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-navy-600 opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-navy-900" />
              </span>
              Portal Pengumpulan Karya · PADECO 2026
            </p>

            <h1 id="hero-title" className="hero-title hero-rise" style={{ '--delay': '80ms' }}>
              <span className="block">Pengumpulan</span>
              <span className="block">Karya Lomba</span>
              <span className="block">
                <span className="relative inline-block">
                  Padeco
                  <svg
                    className="hero-swoosh"
                    viewBox="0 0 250 22"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M5 14.5C44 6 94 17.5 139 10.5C171 5.5 206 8 245 13.5" pathLength="1" />
                  </svg>
                </span>
                <span className="text-navy-600">.</span>
              </span>
            </h1>

            <p
              className="hero-lead hero-rise"
              style={{ '--delay': '160ms' }}
            >
              {galleryPublished
                ? 'Sudah selesai berkarya? Kumpulkan tautan video karyamu di sini. Cukup isi nama tim atau anggota, asal sekolah/instansi, dan link YouTube — karyamu langsung tampil di galeri publik untuk dilihat semua peserta.'
                : 'Sudah selesai berkarya? Kumpulkan tautan video karyamu di sini. Cukup isi nama tim atau anggota, asal sekolah/instansi, dan link YouTube — hasil karya akan dipublikasikan setelah tahap penilaian selesai.'}
            </p>

            <div className="hero-rise mt-7 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ '--delay': '240ms' }}>
              <a href="#kumpulkan" className="btn btn-primary group w-full sm:w-auto">
                <span>Kumpulkan Karya</span>
                <span className="btn-icon-chip bg-cream text-navy-900 group-hover:translate-y-0.5">
                  <ArrowDown size={15} strokeWidth={2.6} aria-hidden="true" />
                </span>
              </a>
              <a href="#galeri" className="btn btn-secondary group w-full sm:w-auto">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-navy-900 text-cream transition-transform duration-300 group-hover:scale-105">
                  <Play size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                </span>
                <span>Lihat Karya Peserta</span>
                <ArrowUpRight
                  size={16}
                  strokeWidth={2.4}
                  className="opacity-50 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </a>
            </div>

            <div className="hero-rise mt-6" style={{ '--delay': '320ms' }}>
              <HeroCountdown deadlineIso={deadlineIso} deadlineLabel={deadlineLabel} />
            </div>
          </div>

          {/* Kolom visual */}
          <HeroShowcase totalWorks={stats.totalWorks} />
        </div>

        {/* Strip statistik */}
        <div className="hero-stats" data-reveal>
          <div className="hero-stats-intro">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-navy-800">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-navy-600 opacity-40" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-navy-900" />
              </span>
              Galeri publik
            </p>
            <p className="mt-2 max-w-[230px] text-sm font-medium leading-relaxed text-muted">
              {galleryPublished
                ? 'Angka ini diperbarui otomatis setiap ada karya baru yang dikirim.'
                : 'Galeri karya disembunyikan sementara selama tahap penilaian berlangsung.'}
            </p>
          </div>

          <div className="hero-stats-grid">
            <div className="stat-item">
              <span className="stat-icon" aria-hidden="true">
                <FileVideo2 size={19} strokeWidth={2.1} />
              </span>
              <div>
                <p className="stat-value">{padTwo(stats.totalWorks)}</p>
                <p className="stat-label">Karya terkumpul</p>
              </div>
            </div>
            <div className="stat-item">
              <span className="stat-icon" aria-hidden="true">
                <Building2 size={19} strokeWidth={2.1} />
              </span>
              <div>
                <p className="stat-value">
                  {galleryPublished ? padTwo(stats.totalInstitutions) : '—'}
                </p>
                <p className="stat-label">Institusi terlibat</p>
              </div>
            </div>
            <div className="stat-item">
              <span className="stat-icon" aria-hidden="true">
                <Users size={19} strokeWidth={2.1} />
              </span>
              <div>
                <p className="stat-value">{galleryPublished ? padTwo(stats.totalNames) : '—'}</p>
                <p className="stat-label">Nama terdaftar</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
