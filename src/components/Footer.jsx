import { ArrowUp, ArrowUpRight, CalendarDays, Database, LockKeyhole, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { YouTubeIcon } from './BrandIcons';

const FOOTER_LINKS = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'kumpulkan', label: 'Kumpulkan Karya' },
  { id: 'galeri', label: 'Galeri Karya' },
];

export function Footer() {
  return (
    <footer className="site-footer" aria-labelledby="footer-title">
      <span className="footer-orbit footer-orbit-1" aria-hidden="true" />
      <span className="footer-orbit footer-orbit-2" aria-hidden="true" />

      <div className="container-wide relative z-10">
        <div className="footer-cta">
          <div className="max-w-[610px]">
            <p className="eyebrow eyebrow-dark">
              <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
              {APP_CONFIG.eventName}
            </p>
            <h2 id="footer-title" className="footer-title">
              Karya hebat layak untuk dilihat.
            </h2>
            <p className="footer-lead">
              Satu tautan bisa membuka pintu apresiasi. Kumpulkan karyamu sebelum{' '}
              {APP_CONFIG.deadlineLabel} dan jadi bagian dari galeri PADECO 2026.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <a href="#kumpulkan" className="btn btn-cream group">
              <span>Kumpulkan Karya</span>
              <span className="btn-icon-chip bg-navy-900 text-cream group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
                <ArrowUpRight size={15} strokeWidth={2.6} aria-hidden="true" />
              </span>
            </a>
            <a href="#galeri" className="btn btn-outline-cream">
              <span>Lihat Galeri</span>
            </a>
          </div>
        </div>

        <div className="footer-grid">
          <div>
            <a href="#beranda" className="footer-brand" aria-label="PADECO 2026 — kembali ke beranda">
              <span className="footer-logo">
                <img src="/logo-padeco.png" alt="Logo PADECO" width="56" height="56" />
              </span>
              <span>
                <span className="block text-[19px] font-extrabold tracking-[-0.03em] text-cream">
                  PADECO <span className="text-periwinkle">2026</span>
                </span>
                <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.17em] text-cream/50">
                  Portal Pengumpulan Karya
                </span>
              </span>
            </a>

            <p className="mt-5 max-w-[360px] text-sm font-medium leading-relaxed text-cream/65">
              “{APP_CONFIG.theme}.” Wadah karya digital bagi pelajar, mahasiswa, dan masyarakat umum
              yang diselenggarakan oleh {APP_CONFIG.organizer}.
            </p>
          </div>

          <nav aria-label="Navigasi footer">
            <h3 className="footer-col-title">Navigasi</h3>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_LINKS.map((link) => (
                <li key={link.id}>
                  <a href={`#${link.id}`} className="footer-link">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="footer-col-title">Informasi</h3>
            <ul className="mt-4 space-y-3.5 text-[13px] font-medium leading-relaxed text-cream/70">
              <li className="flex items-start gap-2.5">
                <CalendarDays size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-periwinkle" aria-hidden="true" />
                <span>
                  Batas pengumpulan
                  <span className="block font-bold text-cream/90">{APP_CONFIG.deadlineLabel}</span>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <YouTubeIcon size={15} className="mt-0.5 shrink-0 text-periwinkle" aria-hidden="true" />
                <span>
                  Format karya
                  <span className="block font-bold text-cream/90">Tautan video YouTube (Publik / Unlisted)</span>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Database size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-periwinkle" aria-hidden="true" />
                <span>
                  Penyimpanan data
                  <span className="block font-bold text-cream/90">
                    Tersimpan di server PADECO 2026
                  </span>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            © 2026 PADECO · {APP_CONFIG.organizer}
          </p>
          <div className="flex items-center gap-3">
            <p className="hidden text-[11px] font-semibold text-cream/45 lg:block">
              Dibangun untuk PADECO 2026
            </p>
            <a href="#/admin" className="footer-admin-link" title="Masuk ke dashboard admin">
              <LockKeyhole size={12} strokeWidth={2.3} aria-hidden="true" />
              <span>Admin</span>
            </a>
            <a href="#beranda" className="footer-top-btn" aria-label="Kembali ke atas halaman">
              <ArrowUp size={17} strokeWidth={2.4} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      <p className="footer-watermark" aria-hidden="true">
        PADECO
      </p>
    </footer>
  );
}
