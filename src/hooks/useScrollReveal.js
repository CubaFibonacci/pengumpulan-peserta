import { useEffect } from 'react';

/**
 * Animasi masuk halus untuk elemen ber-atribut `data-reveal` saat masuk viewport.
 * Menghormati preferensi `prefers-reduced-motion`.
 *
 * @param {unknown} [dependency] Nilai yang berubah ketika elemen `data-reveal`
 *   baru di-mount ulang (misalnya `key` galeri), agar elemen baru ikut diamati.
 */
export function useScrollReveal(dependency) {
  useEffect(() => {
    const elements = Array.from(
      document.querySelectorAll('[data-reveal]:not(.is-revealed)'),
    );
    if (elements.length === 0) return undefined;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      elements.forEach((element) => element.classList.add('is-revealed'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [dependency]);
}
