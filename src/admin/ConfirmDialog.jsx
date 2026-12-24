import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useModalTransition } from '../hooks/useModalTransition';
import { useDialogFocusTrap } from './useDialogFocusTrap';

/**
 * Dialog konfirmasi untuk aksi penting (hapus, reset, dll.).
 * `onConfirm` boleh mengembalikan Promise; dialog menampilkan status sibuk dan
 * tetap terbuka bila Promise ditolak (error sudah ditampilkan oleh pemanggil).
 * Saat `onConfirm` berhasil, dialog menutup dengan animasi lalu memanggil
 * `onCancel` agar induk meng-unmount-nya.
 */
export function ConfirmDialog({
  title,
  description,
  detail,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  busyLabel = 'Memproses...',
  variant = 'danger',
  icon,
  confirmText,
  onConfirm,
  onCancel,
}) {
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  const confirmInputRef = useRef(null);
  const canCloseRef = useRef(true);
  const [isBusy, setIsBusy] = useState(false);
  const [typedConfirm, setTypedConfirm] = useState('');
  const { isClosing, requestClose } = useModalTransition(onCancel);
  const requiresTypedConfirm = typeof confirmText === 'string' && confirmText.length > 0;
  const isConfirmMatched = !requiresTypedConfirm || typedConfirm === confirmText;

  const handleCancel = () => {
    if (isBusy) return;
    requestClose();
  };

  useDialogFocusTrap({
    panelRef,
    initialFocusRef: requiresTypedConfirm ? confirmInputRef : cancelRef,
    onClose: handleCancel,
    canCloseRef,
  });

  const handleConfirm = async () => {
    if (canCloseRef.current === false || !isConfirmMatched) return;

    canCloseRef.current = false;
    setIsBusy(true);

    try {
      await onConfirm();
      canCloseRef.current = true;
      setIsBusy(false);
      requestClose();
    } catch {
      // Error sudah ditangani pemanggil (toast). Dialog tetap terbuka agar bisa dicoba lagi.
      canCloseRef.current = true;
      setIsBusy(false);
    }
  };

  return createPortal(
    <div
      className={`adm-overlay adm-dialog-overlay ${isClosing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleCancel();
      }}
    >
      <div
        ref={panelRef}
        className={`adm-dialog-panel is-${variant}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="adm-confirm-title"
        aria-describedby="adm-confirm-desc"
      >
        <button
          type="button"
          className="adm-dialog-close"
          onClick={handleCancel}
          disabled={isBusy}
          aria-label="Tutup dialog"
        >
          <X size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>

        <span className="adm-dialog-icon" aria-hidden="true">
          {icon}
        </span>
        <h2 id="adm-confirm-title" className="adm-dialog-title">
          {title}
        </h2>
        <div id="adm-confirm-desc" className="adm-dialog-text">
          {description}
        </div>
        {detail && <div className="adm-dialog-detail">{detail}</div>}

        {requiresTypedConfirm && (
          <div className="adm-dialog-confirm">
            <label htmlFor="adm-confirm-text" className="adm-dialog-confirm-label">
              Ketik <strong>{confirmText}</strong> untuk mengonfirmasi
            </label>
            <input
              ref={confirmInputRef}
              id="adm-confirm-text"
              type="text"
              className="adm-input adm-dialog-confirm-input"
              value={typedConfirm}
              onChange={(event) => setTypedConfirm(event.target.value)}
              placeholder={confirmText}
              autoComplete="off"
              spellCheck="false"
              disabled={isBusy}
              aria-describedby="adm-confirm-text-help"
            />
            <p id="adm-confirm-text-help" className="adm-helper">
              Tombol konfirmasi aktif setelah teks yang diketik sama persis.
            </p>
          </div>
        )}

        <div className="adm-dialog-actions">
          <button
            ref={cancelRef}
            type="button"
            className="adm-btn adm-btn-secondary"
            onClick={handleCancel}
            disabled={isBusy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`adm-btn ${variant === 'danger' ? 'adm-btn-danger' : 'adm-btn-primary'}`}
            onClick={handleConfirm}
            disabled={isBusy || !isConfirmMatched}
          >
            {isBusy ? (
              <>
                <span className="adm-spinner" aria-hidden="true" />
                <span>{busyLabel}</span>
              </>
            ) : (
              <span>{confirmLabel}</span>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
