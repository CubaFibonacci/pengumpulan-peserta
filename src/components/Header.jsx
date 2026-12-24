import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Clock, Menu, Sparkles, X } from 'lucide-react';
import { APP_CONFIG } from '../config/app';

const BASE_NAV_ITEMS = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'kumpulkan', label: 'Kumpulkan Karya' },
  { id: 'galeri', label: 'Galeri Karya' },
];

export function Header({ leaderboardPublished = false }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('beranda');

  const navItems = useMemo(
    () =>
      leaderboardPublished === true
        ? [...BASE_NAV_ITEMS, { id: 'leaderboard', label: 'Leaderboard' }]
        : BASE_NAV_ITEMS,
    [leaderboardPublished],
  );

  // Bayangan header, progress bar, dan penanda bagian aktif saat halaman digulir.
  useEffect(() => {
    let frameId = null;

    const updateOnScroll = () => {
      frameId = null;
      const scrollTop = window.scrollY;
      const doc = document.documentElement;
      const scrollableHeight = doc.scrollHeight - window.innerHeight;
      const progress = scrollableHeight > 0 ? (scrollTop / scrollableHeight) * 100 : 0;

      setIsScrolled(scrollTop > 12);
      setScrollProgress(Math.min(100, Math.max(0, progress)));

      // Scroll spy: bagian yang tepi atasnya sudah melewati garis acuan (38% viewport).
      const probe = scrollTop + window.innerHeight * 0.38;
      let currentSection = 'beranda';

      navItems.forEach((item) => {
        const section = document.getElementById(item.id);
        if (!section) return;
        const sectionTop = section.getBoundingClientRect().top + scrollTop;
        if (sectionTop <= probe) currentSection = item.id;
      });

      // Di dasar halaman, bagian terakhir tetap dianggap aktif.
      if (scrollableHeight > 0 && scrollTop >= scrollableHeight - 4) {
        currentSection = navItems[navItems.length - 1].id;
      }

      setActiveSection(currentSection);
    };

    const handleScroll = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [navItems]);

  // Tutup menu seluler dengan Escape atau saat layar melebar.
  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsMenuOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  const handleNavClick = (sectionId) => {
    setActiveSection(sectionId);
    closeMenu();
  };

  return (
    <>
      <div className="topbar">
        <div className="container-wide flex h-9 items-center justify-between gap-4 text-[11px] font-semibold tracking-[0.01em]">
          <p className="flex min-w-0 items-center gap-1.5 text-cream/85">
            <Sparkles size={12} className="shrink-0 text-periwinkle" aria-hidden="true" />
            <span className="truncate">
              <span className="sm:hidden">{APP_CONFIG.eventName}</span>
              <span className="hidden sm:inline">
                {APP_CONFIG.eventName} · {APP_CONFIG.organizer}
              </span>
            </span>
          </p>
          <p className="flex shrink-0 items-center gap-1.5 text-cream/80">
            <Clock size={12} aria-hidden="true" />
            <span className="hidden md:inline">Batas pengumpulan {APP_CONFIG.deadlineLabel}</span>
            <span className="md:hidden">Batas akhir: 23 Des 2026</span>
          </p>
        </div>
      </div>

      <header className={`site-header ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="container-wide flex h-[72px] items-center justify-between gap-3">
          <a
            href="#beranda"
            className="brand group"
            aria-label="PADECO 2026 — kembali ke beranda"
            onClick={() => handleNavClick('beranda')}
          >
            <img
              src="/logo-padeco.png"
              alt="Logo PADECO"
              width="52"
              height="52"
              className="h-[50px] w-[50px] shrink-0 object-contain transition-transform duration-500 group-hover:-rotate-12"
            />
            <span className="flex min-w-0 flex-col leading-none">
              <span className="text-[17px] font-extrabold tracking-[-0.035em] text-navy-950 sm:text-[19px]">
                PADECO <span className="text-navy-700">2026</span>
              </span>
              <span className="mt-1.5 truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-muted sm:text-[10px]">
                Portal Pengumpulan Karya
              </span>
            </span>
          </a>

          <nav
            className="hidden items-center gap-1 rounded-full border border-navy-900/8 bg-white/60 p-1.5 shadow-[0_4px_16px_-12px_rgba(10,29,75,0.45)] backdrop-blur lg:flex"
            aria-label="Navigasi utama"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={`nav-link ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={() => setActiveSection(item.id)}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <a
                href="#kumpulkan"
                className="btn btn-primary btn-compact group"
                onClick={() => handleNavClick('kumpulkan')}
              >
                <span>Kumpulkan Karya</span>
                <span className="btn-icon-chip bg-cream text-navy-900 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight size={15} strokeWidth={2.6} aria-hidden="true" />
                </span>
              </a>
            </div>

            <button
              type="button"
              className="menu-toggle grid lg:hidden"
              aria-expanded={isMenuOpen}
              aria-controls="mobile-menu"
              aria-label={isMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              onClick={() => setIsMenuOpen((open) => !open)}
            >
              {isMenuOpen ? (
                <X size={20} strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <Menu size={20} strokeWidth={2.4} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="header-progress" aria-hidden="true">
          <span style={{ width: `${scrollProgress}%` }} />
        </div>

        {isMenuOpen && (
          <>
            {/* Backdrop di-portal ke body agar tidak terpengaruh backdrop-filter header. */}
            {createPortal(
              <button
                type="button"
                className="menu-backdrop"
                aria-label="Tutup menu navigasi"
                tabIndex={-1}
                onClick={closeMenu}
              />,
              document.body,
            )}
            <div id="mobile-menu" className="mobile-menu lg:hidden">
              <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
                Menu navigasi
              </p>
              <nav aria-label="Navigasi seluler" className="flex flex-col gap-1">
                {navItems.map((item, index) => {
                  const isActive = activeSection === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`mobile-nav-link ${isActive ? 'is-active' : ''}`}
                      aria-current={isActive ? 'location' : undefined}
                      onClick={() => handleNavClick(item.id)}
                    >
                      <span className="flex items-center gap-3">
                        <span className="text-[11px] font-extrabold opacity-45">0{index + 1}</span>
                        {item.label}
                      </span>
                      <ArrowUpRight size={16} strokeWidth={2.4} aria-hidden="true" />
                    </a>
                  );
                })}
              </nav>

              <a
                href="#kumpulkan"
                className="btn btn-primary group mt-4 w-full"
                onClick={() => handleNavClick('kumpulkan')}
              >
                <span>Kumpulkan Karya</span>
                <span className="btn-icon-chip bg-cream text-navy-900">
                  <ArrowUpRight size={15} strokeWidth={2.6} aria-hidden="true" />
                </span>
              </a>
              <p className="mt-3 text-center text-[11px] font-semibold text-muted">
                Batas pengumpulan {APP_CONFIG.deadlineLabel}
              </p>
            </div>
          </>
        )}
      </header>
    </>
  );
}
