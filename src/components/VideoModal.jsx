import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Building2, CalendarDays, X } from 'lucide-react';
import { useModalTransition } from '../hooks/useModalTransition';
import { formatDateId } from '../utils/format';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/**
 * Lightbox pemutar video YouTube di dalam halaman.
 * - Klik backdrop / tombol tutup / Escape untuk menutup (dengan animasi keluar).
 * - Fokus terkunci di dalam dialog dan dikembalikan ke pemicu semula.
 */
export function VideoModal({ submission, onClose }) {
  const panelRef = useRef(null);
  const closeButtonRef = useRef(null);
  const { isClosing, requestClose } = useModalTransition(onClose);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = panelRef.current?.querySelectorAll(FOCUSABLE_SELECTOR);
      if (!focusable || focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelRef.current?.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [requestClose]);

  const embedUrl = `https://www.youtube-nocookie.com/embed/${submission.youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  const [primaryName, ...otherNames] = submission.members;

  return createPortal(
    <div
      className={`video-modal ${isClosing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={panelRef}
        className="video-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-modal-title"
      >
        <div className="video-modal-head">
          <div className="min-w-0">
            <p className="video-modal-kicker">
              <span className="h-1.5 w-1.5 rounded-full bg-periwinkle" aria-hidden="true" />
              Memutar karya peserta
            </p>
            <h2 id="video-modal-title" className="video-modal-title">
              {primaryName}
            </h2>
            {otherNames.length > 0 && (
              <p className="video-modal-sub">{otherNames.join(' · ')}</p>
            )}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="video-modal-close"
            onClick={requestClose}
            aria-label="Tutup pemutar video"
          >
            <X size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>

        <div className="video-modal-frame">
          <iframe
            src={embedUrl}
            title={`Video karya ${submission.members.join(', ')}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>

        <div className="video-modal-foot">
          <div className="min-w-0 space-y-1">
            <p className="flex items-center gap-2 text-[13px] font-bold text-cream">
              <Building2 size={14} strokeWidth={2.2} className="shrink-0 text-periwinkle" aria-hidden="true" />
              <span className="truncate">{submission.institution}</span>
            </p>
            <p className="flex items-center gap-2 text-[11px] font-semibold text-cream/55">
              <CalendarDays size={12} strokeWidth={2.2} aria-hidden="true" />
              Diunggah {formatDateId(submission.createdAt)}
            </p>
          </div>

          <a
            href={submission.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-cream btn-compact group shrink-0"
          >
            <span>Buka di YouTube</span>
            <ArrowUpRight
              size={15}
              strokeWidth={2.6}
              className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
