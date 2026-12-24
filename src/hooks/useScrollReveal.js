import { useEffect } from 'react';

const REVEAL_SELECTOR = '[data-reveal]:not(.is-revealed)';

/**
 * Animasi masuk halus untuk elemen ber-atribut `data-reveal` saat masuk viewport.
 * Menghormati preferensi `prefers-reduced-motion` dan ikut mengamati elemen yang
 * di-mount secara dinamis (misalnya Leaderboard setelah `GET /api/status` selesai
 * atau toolbar galeri saat status publikasi berubah).
 *
 * @param {unknown} [dependency] Nilai yang berubah ketika elemen `data-reveal`
 *   baru di-mount ulang (misalnya `key` galeri), agar pemindaian diulang.
 */
export function useScrollReveal(dependency) {
  useEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canObserve = !prefersReducedMotion && typeof IntersectionObserver !== 'undefined';

    // `threshold: 0` memastikan section yang sangat tinggi (mis. daftar leaderboard
    // panjang di layar ponsel) tetap langsung terungkap begitu menyentuh viewport.
    const observer = canObserve
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-revealed');
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0, rootMargin: '0px 0px -4% 0px' },
        )
      : null;

    const observed = new WeakSet();

    const scan = (root = document) => {
      if (!root) return;
      const elements = [];
      if (root instanceof Element && root.matches(REVEAL_SELECTOR)) {
        elements.push(root);
      }
      if (typeof root.querySelectorAll === 'function') {
        elements.push(...root.querySelectorAll(REVEAL_SELECTOR));
      }

      elements.forEach((element) => {
        if (!observer) {
          element.classList.add('is-revealed');
          return;
        }
        if (observed.has(element)) return;
        observed.add(element);
        observer.observe(element);
      });
    };

    scan(document);

    const mutationObserver =
      typeof MutationObserver !== 'undefined' && document.body
        ? new MutationObserver((mutations) => {
            for (const mutation of mutations) {
              for (const node of mutation.addedNodes) {
                if (node instanceof Element) scan(node);
              }
            }
          })
        : null;

    mutationObserver?.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver?.disconnect();
      observer?.disconnect();
    };
  }, [dependency]);
}
