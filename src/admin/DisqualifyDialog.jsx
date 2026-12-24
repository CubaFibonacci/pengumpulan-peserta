import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Ban, X } from 'lucide-react';
import { useModalTransition } from '../hooks/useModalTransition';
import { useDialogFocusTrap } from './useDialogFocusTrap';
import {
  DISQUALIFICATION_LABEL,
  DISQUALIFY_QUICK_REASONS,
  DISQUALIFY_REASON_MAX_LENGTH,
  DISQUALIFY_REASON_MIN_LENGTH,
} from './disqualifyReasons';

/**
 * Modal konfirmasi untuk menandai peserta sebagai **DIDISKUALIFIKASI (DIS)**.
 * Alasan WAJIB diisi (min. beberapa karakter) sebelum menyimpan; menyediakan
 * quick-fill opsional. Aksi ini tidak menghapus data — hanya mengubah status.
 *
 * @param {{
 *   submission: object,
 *   onConfirm: (reason: string) => Promise<unknown>,
 *   onCancel: () => void
 * }} props
 */
export function DisqualifyDialog({ submission, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const panelRef = useRef(null);
  const textareaRef = useRef(null);
  const cancelRef = useRef(null);
  const canCloseRef = useRef(true);

  const { isClosing, requestClose } = useModalTransition(onCancel);

  const lead = submission?.members?.[0] ?? 'Peserta';
  const trimmedLength = reason.trim().length;
  const isReasonValid =
    trimmedLength >= DISQUALIFY_REASON_MIN_LENGTH && trimmedLength <= DISQUALIFY_REASON_MAX_LENGTH;

  const handleCancel = () => {
    if (isBusy) return;
    requestClose();
  };

  useDialogFocusTrap({
    panelRef,
    initialFocusRef: textareaRef,
    onClose: handleCancel,
    canCloseRef,
  });

  const handleConfirm = async () => {
    if (canCloseRef.current === false || isBusy) return;

    if (trimmedLength < DISQUALIFY_REASON_MIN_LENGTH) {
      setError(`Alasan diskualifikasi minimal ${DISQUALIFY_REASON_MIN_LENGTH} karakter.`);
      textareaRef.current?.focus();
      return;
    }

    canCloseRef.current = false;
    setIsBusy(true);
    setError('');

    try {
      await onConfirm(reason.trim());
      canCloseRef.current = true;
      setIsBusy(false);
      requestClose();
    } catch (caught) {
      canCloseRef.current = true;
      setIsBusy(false);
      const fieldError = caught?.fieldErrors?.reason;
      if (fieldError) setError(fieldError);
      // Error lain sudah ditampilkan oleh pemanggil (toast); dialog tetap terbuka.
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
        className="adm-dialog-panel is-danger adm-dis-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="adm-dis-title"
        aria-describedby="adm-dis-desc"
      >
        <button
          type="button"
          className="adm-dialog-close"
          onClick={handleCancel}
          disabled={isBusy}
          aria-label="Tutup dialog diskualifikasi"
        >
          <X size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>

        <span className="adm-dialog-icon" aria-hidden="true">
          <Ban size={22} strokeWidth={2.2} />
        </span>

        <h2 id="adm-dis-title" className="adm-dialog-title">
          Diskualifikasi peserta ini?
        </h2>
        <div id="adm-dis-desc" className="adm-dialog-text">
          <strong>{lead}</strong>
          {submission?.institution ? ` — ${submission.institution}` : ''} akan ditandai{' '}
          <strong>{DISQUALIFICATION_LABEL}</strong>. Peserta tidak lagi dihitung sebagai kandidat
          juara pada Leaderboard &amp; Top 5, tetapi <strong>seluruh data karya dan penilaian tetap
          tersimpan</strong> dan dapat dipulihkan kapan saja.
        </div>

        <div className="adm-dis-field">
          <div className="adm-label-row">
            <label htmlFor="adm-dis-reason" className="adm-label">
              Alasan diskualifikasi <span className="adm-label-optional">(wajib)</span>
            </label>
            <span
              className={`adm-label-meta ${
                trimmedLength > DISQUALIFY_REASON_MAX_LENGTH ? 'is-over' : ''
              }`}
            >
              {trimmedLength}/{DISQUALIFY_REASON_MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="adm-dis-reason"
            ref={textareaRef}
            rows={3}
            maxLength={DISQUALIFY_REASON_MAX_LENGTH}
            className="adm-textarea adm-dis-textarea"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError('');
            }}
            disabled={isBusy}
            placeholder="Tuliskan alasan diskualifikasi (mis. pelanggaran aturan periode pengerjaan 17–23 Desember 2026)..."
            aria-invalid={Boolean(error)}
            aria-describedby="adm-dis-reason-help"
          />

          <p id="adm-dis-reason-help" className="adm-helper">
            Minimal {DISQUALIFY_REASON_MIN_LENGTH} karakter. Alasan ini tersimpan sebagai jejak audit
            (beserta waktu dan pelaku) dan tidak ditampilkan ke publik.
          </p>

          <div className="adm-dis-quick" role="group" aria-label="Isian cepat alasan diskualifikasi">
            <span className="adm-dis-quick-label">Isian cepat:</span>
            <div className="adm-dis-quick-list">
              {DISQUALIFY_QUICK_REASONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="adm-dis-quick-btn"
                  onClick={() => {
                    setReason(option);
                    setError('');
                  }}
                  disabled={isBusy}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="adm-error" role="alert">
              <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="adm-dialog-actions">
          <button
            ref={cancelRef}
            type="button"
            className="adm-btn adm-btn-secondary"
            onClick={handleCancel}
            disabled={isBusy}
          >
            Batal
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-danger"
            onClick={handleConfirm}
            disabled={isBusy || !isReasonValid}
          >
            {isBusy ? (
              <>
                <span className="adm-spinner" aria-hidden="true" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Ban size={15} strokeWidth={2.5} aria-hidden="true" />
                <span>Tandai Didiskualifikasi</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
