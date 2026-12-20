import { useEffect } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';

/**
 * Notifikasi mengambang di bagian bawah layar.
 * `toast`: { id, title, message, actionLabel?, onAction?, variant?, duration? }
 */
export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onClose, toast.duration ?? 6500);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div key={toast.id} className={`toast ${isError ? 'is-error' : ''}`}>
        <span className="toast-icon" aria-hidden="true">
          {isError ? <X size={17} strokeWidth={3} /> : <Check size={17} strokeWidth={3} />}
        </span>

        <div className="min-w-0 flex-1">
          <p className="toast-title">{toast.title}</p>
          {toast.message && <p className="toast-message">{toast.message}</p>}
        </div>

        {toast.actionLabel && (
          <button
            type="button"
            className="toast-action"
            onClick={() => {
              toast.onAction?.();
              onClose();
            }}
          >
            <span>{toast.actionLabel}</span>
            <ArrowRight size={14} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}

        <button type="button" className="toast-close" onClick={onClose} aria-label="Tutup notifikasi">
          <X size={16} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
