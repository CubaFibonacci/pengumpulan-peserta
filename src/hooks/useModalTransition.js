import { useCallback, useEffect, useRef, useState } from 'react';

/** Durasi animasi keluar modal (harus selaras dengan CSS `is-closing`). */
export const MODAL_EXIT_DURATION_MS = 180;

function shouldReduceMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Mengatur transisi keluar modal: saat pengguna menutup, komponen tetap
 * terpasang sebentar dengan status `isClosing` agar animasi CSS selesai lebih
 * dulu sebelum `onClose` dipanggil (komponen di-unmount oleh induk).
 *
 * @param {() => void} onClose
 * @param {number} [duration]
 * @returns {{ isClosing: boolean, requestClose: () => void }}
 */
export function useModalTransition(onClose, duration = MODAL_EXIT_DURATION_MS) {
  const [isClosing, setIsClosing] = useState(false);
  const closingRef = useRef(false);
  const timerRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    },
    [],
  );

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    if (shouldReduceMotion() || duration <= 0) {
      onCloseRef.current?.();
      return;
    }

    setIsClosing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onCloseRef.current?.();
    }, duration);
  }, [duration]);

  return { isClosing, requestClose };
}
