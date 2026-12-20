import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Building2,
  ClipboardPen,
  GitBranch,
  Globe,
  MessageSquareText,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { YouTubeIcon } from '../components/BrandIcons';
import { YouTubeThumbnail } from '../components/YouTubeThumbnail';
import { formatDateTimeId } from '../utils/format';
import {
  createScoreDraft,
  formatAverageScore,
  formatScoreNumber,
  MAX_TOTAL_SCORE,
  parseCriterionScore,
  SCORE_CRITERIA,
  SCORE_CRITERION_KEYS,
  SCORE_MAX,
  SCORE_MIN,
  SCORE_NOTE_MAX_LENGTH,
  summarizeScoreDraft,
  validateScoreDraft,
} from '../utils/scoring';
import { useModalTransition } from '../hooks/useModalTransition';
import { useDialogFocusTrap } from './useDialogFocusTrap';

function allTouched() {
  const touched = {};
  SCORE_CRITERION_KEYS.forEach((key) => {
    touched[key] = true;
  });
  touched.note = true;
  return touched;
}

/**
 * Modal penilaian juri: lima kriteria (slider + input angka 0–100), ringkasan
 * total & rata-rata real-time, dan catatan/feedback opsional.
 *
 * @param {{
 *   submission: object,
 *   score?: object | null,
 *   onClose: () => void,
 *   onSave: (payload: { scores: Record<string, number>, note: string }) => Promise<object>
 * }} props
 */
export function AdminScoringModal({ submission, score = null, onClose, onSave }) {
  const isEdit = Boolean(score);
  const [draft, setDraft] = useState(() => createScoreDraft(score));
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const panelRef = useRef(null);
  const firstInputRef = useRef(null);
  const inputRefs = useRef({});
  const noteRef = useRef(null);
  const canCloseRef = useRef(true);

  const { isClosing, requestClose } = useModalTransition(onClose);

  const requestDismiss = () => {
    if (isSaving) return;
    requestClose();
  };

  useDialogFocusTrap({
    panelRef,
    initialFocusRef: firstInputRef,
    onClose: requestDismiss,
    canCloseRef,
  });

  const summary = useMemo(() => summarizeScoreDraft(draft), [draft]);
  const noteLength = draft.note.length;
  const noteError = touched.note ? errors.note : '';
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round((summary.total / MAX_TOTAL_SCORE) * 100)),
  );

  const updateDraftField = (key, value) => {
    const nextDraft = { ...draft, [key]: value };
    setDraft(nextDraft);
    setSaveError('');

    if (touched[key]) {
      const nextError =
        key === 'note'
          ? value.trim().length > SCORE_NOTE_MAX_LENGTH
            ? `Catatan maksimal ${SCORE_NOTE_MAX_LENGTH} karakter.`
            : ''
          : parseCriterionScore(value).error;
      setErrors((previous) => ({ ...previous, [key]: nextError }));
    }
  };

  const handleNumberChange = (key) => (event) => {
    updateDraftField(key, event.target.value);
  };

  const handleNumberBlur = (key) => () => {
    setTouched((previous) => ({ ...previous, [key]: true }));
    setErrors((previous) => ({
      ...previous,
      [key]: parseCriterionScore(draft[key]).error,
    }));
  };

  const handleSliderChange = (key) => (event) => {
    updateDraftField(key, event.target.value);
    if (touched[key]) {
      setErrors((previous) => ({ ...previous, [key]: '' }));
    }
  };

  const focusFirstInvalid = (fieldErrors) => {
    const firstCriterion = SCORE_CRITERIA.find((item) => fieldErrors[item.key]);
    if (firstCriterion) {
      inputRefs.current[firstCriterion.key]?.focus();
    } else if (fieldErrors.note) {
      noteRef.current?.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const result = validateScoreDraft(draft);
    setTouched(allTouched());
    setErrors(result.errors);
    setSaveError('');

    if (!result.valid) {
      focusFirstInvalid(result.errors);
      return;
    }

    canCloseRef.current = false;
    setIsSaving(true);

    try {
      await onSave(result.payload);
      canCloseRef.current = true;
      requestClose();
    } catch (error) {
      canCloseRef.current = true;
      setIsSaving(false);

      if (error && typeof error === 'object' && error.fieldErrors) {
        setErrors((previous) => ({ ...previous, ...error.fieldErrors }));
        setTouched(allTouched());
        focusFirstInvalid(error.fieldErrors);
      } else {
        setSaveError(
          error instanceof Error && error.message
            ? error.message
            : 'Maaf, penilaian belum berhasil disimpan. Coba beberapa saat lagi.',
        );
      }
    }
  };

  const lead = submission.members[0];
  const otherMembers = submission.members.slice(1);
  const existingSummary = score?.scores ? summarizeScoreDraft(score.scores) : null;

  return createPortal(
    <div
      className={`adm-overlay adm-modal adm-score-modal ${isClosing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestDismiss();
      }}
    >
      <div
        ref={panelRef}
        className="adm-modal-panel adm-score-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adm-score-modal-title"
      >
        <form className="adm-modal-form" onSubmit={handleSubmit} noValidate aria-busy={isSaving}>
          <div className="adm-modal-head adm-score-modal-head">
            <div className="adm-modal-head-main">
              <span className="adm-modal-icon" aria-hidden="true">
                <ClipboardPen size={19} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <p className="adm-eyebrow">{isEdit ? 'Edit Nilai' : 'Beri Nilai'}</p>
                <h2 id="adm-score-modal-title" className="adm-modal-title">
                  {lead}
                </h2>
                <p className="adm-modal-sub">
                  {otherMembers.length > 0
                    ? `${otherMembers.join(' · ')} — ${submission.institution}`
                    : submission.institution}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="adm-modal-close"
              onClick={requestDismiss}
              disabled={isSaving}
              aria-label="Tutup modal penilaian"
            >
              <X size={19} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="adm-modal-body adm-score-modal-body">
            {/* Ringkasan karya yang dinilai */}
            <div className="adm-score-work">
              <span className="adm-score-work-thumb" aria-hidden="true">
                <YouTubeThumbnail
                  key={submission.youtubeId}
                  videoId={submission.youtubeId}
                  alt=""
                  className="adm-thumb-img"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="adm-score-work-inst">
                  <Building2 size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span className="truncate" title={submission.institution}>
                    {submission.institution}
                  </span>
                </p>
                <p className="adm-score-work-meta">
                  {submission.members.length} nama · {lead}
                </p>
                {(submission.githubUrl || submission.deploymentUrl) && (
                  <p className="adm-score-work-links">
                    {submission.githubUrl && (
                      <a
                        href={submission.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="adm-link-pill"
                        title={submission.githubUrl}
                        aria-label={`Buka repository GitHub karya ${lead} (tab baru)`}
                      >
                        <GitBranch size={13} strokeWidth={2.3} aria-hidden="true" />
                        <span>Repository</span>
                      </a>
                    )}
                    {submission.deploymentUrl && (
                      <a
                        href={submission.deploymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="adm-link-pill"
                        title={submission.deploymentUrl}
                        aria-label={`Buka demo live karya ${lead} (tab baru)`}
                      >
                        <Globe size={13} strokeWidth={2.3} aria-hidden="true" />
                        <span>Live Demo</span>
                      </a>
                    )}
                  </p>
                )}
                {isEdit && score?.updatedAt && (
                  <p className="adm-score-work-meta">
                    Penilaian terakhir: {formatDateTimeId(score.updatedAt)}
                    {existingSummary
                      ? ` · ${formatScoreNumber(existingSummary.total)} poin`
                      : ''}
                  </p>
                )}
              </div>
              <a
                href={submission.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="adm-btn adm-btn-secondary adm-btn-sm adm-score-work-link"
              >
                <YouTubeIcon size={14} strokeWidth={2.1} />
                <span>Tonton</span>
              </a>
            </div>

            {/* Lima kriteria penilaian */}
            <div className="adm-score-criteria">
              {SCORE_CRITERIA.map((criterion, index) => {
                const parsed = parseCriterionScore(draft[criterion.key]);
                const sliderValue = parsed.error ? SCORE_MIN : parsed.value;
                const fieldError = touched[criterion.key] ? errors[criterion.key] : '';
                const inputId = `adm-score-${criterion.key}`;
                const errorId = `${inputId}-error`;

                return (
                  <div
                    key={criterion.key}
                    className={`adm-score-field ${fieldError ? 'has-error' : ''}`}
                  >
                    <div className="adm-score-field-head">
                      <div className="min-w-0">
                        <label htmlFor={inputId} className="adm-score-field-label">
                          <span className="adm-score-num" aria-hidden="true">
                            {index + 1}
                          </span>
                          <span>{criterion.label}</span>
                        </label>
                        <p className="adm-score-field-desc">{criterion.description}</p>
                      </div>

                      <div className="adm-score-input-wrap">
                        <input
                          id={inputId}
                          ref={(node) => {
                            inputRefs.current[criterion.key] = node;
                            if (index === 0) firstInputRef.current = node;
                          }}
                          type="number"
                          inputMode="numeric"
                          min={SCORE_MIN}
                          max={SCORE_MAX}
                          step={1}
                          value={draft[criterion.key]}
                          onChange={handleNumberChange(criterion.key)}
                          onBlur={handleNumberBlur(criterion.key)}
                          disabled={isSaving}
                          aria-invalid={Boolean(fieldError)}
                          aria-describedby={fieldError ? errorId : undefined}
                          className="adm-score-number"
                        />
                        <span className="adm-score-max" aria-hidden="true">
                          /100
                        </span>
                      </div>
                    </div>

                    <div className="adm-score-slider-row">
                      <input
                        type="range"
                        min={SCORE_MIN}
                        max={SCORE_MAX}
                        step={1}
                        value={sliderValue}
                        onChange={handleSliderChange(criterion.key)}
                        disabled={isSaving}
                        aria-label={`Geser skor ${criterion.label}`}
                        className="adm-score-slider"
                        style={{ '--score-fill': `${sliderValue}%` }}
                      />
                    </div>

                    {fieldError && (
                      <p id={errorId} className="adm-error adm-score-error" role="alert">
                        <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                        <span>{fieldError}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Ringkasan total & rata-rata real-time */}
            <div className="adm-score-summary" aria-label="Ringkasan nilai sementara">
              <div className="adm-score-summary-main">
                <span className="adm-score-summary-icon" aria-hidden="true">
                  <Sparkles size={17} strokeWidth={2.2} />
                </span>
                <div className="adm-score-summary-block">
                  <p className="adm-score-summary-label">Total Skor</p>
                  <p className="adm-score-summary-value">
                    <span data-score-total>{formatScoreNumber(summary.total)}</span>
                    <span className="adm-score-summary-unit"> / {MAX_TOTAL_SCORE}</span>
                  </p>
                </div>
                <span className="adm-score-summary-divider" aria-hidden="true" />
                <div className="adm-score-summary-block">
                  <p className="adm-score-summary-label">Rata-rata Nilai</p>
                  <p className="adm-score-summary-value">
                    <span data-score-average>
                      {summary.isComplete ? formatAverageScore(summary.average) : '—'}
                    </span>
                    <span className="adm-score-summary-unit"> / 100</span>
                  </p>
                </div>
              </div>
              <div className="adm-score-summary-bar" aria-hidden="true">
                <span style={{ width: `${progressPercent}%` }} />
              </div>
              <p className="adm-score-summary-note">
                {summary.isComplete
                  ? 'Total dan rata-rata dihitung otomatis dari lima kriteria penilaian.'
                  : `${summary.completed} dari 5 kriteria terisi — lengkapi semua kriteria untuk melihat rata-rata akhir.`}
              </p>
            </div>

            {/* Catatan / feedback juri */}
            <div className={`adm-field adm-score-note-field ${noteError ? 'has-error' : ''}`}>
              <div className="adm-label-row">
                <label htmlFor="adm-score-note" className="adm-label">
                  <MessageSquareText
                    size={15}
                    strokeWidth={2.2}
                    className="mr-1.5 inline-block align-[-2px]"
                    aria-hidden="true"
                  />
                  Catatan / Feedback Juri <span className="adm-label-optional">(opsional)</span>
                </label>
                <span
                  className={`adm-label-meta ${noteLength > SCORE_NOTE_MAX_LENGTH ? 'is-over' : ''}`}
                >
                  {noteLength}/{SCORE_NOTE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="adm-score-note"
                ref={noteRef}
                name="scoreNote"
                rows={3}
                maxLength={SCORE_NOTE_MAX_LENGTH}
                value={draft.note}
                onChange={(event) => updateDraftField('note', event.target.value)}
                onBlur={() => setTouched((previous) => ({ ...previous, note: true }))}
                disabled={isSaving}
                placeholder="Tuliskan apresiasi, masukan, atau saran perbaikan untuk tim ini..."
                className="adm-textarea adm-score-note"
                aria-invalid={Boolean(noteError)}
                aria-describedby={noteError ? 'adm-score-note-error' : 'adm-score-note-help'}
              />
              {noteError && (
                <p id="adm-score-note-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{noteError}</span>
                </p>
              )}
              <p id="adm-score-note-help" className="adm-helper">
                Catatan akan ditampilkan di modal detail peserta pada galeri publik. Kosongkan bila
                tidak ada catatan tambahan.
              </p>
            </div>

            {saveError && (
              <div className="adm-form-alert" role="alert">
                <AlertCircle size={17} strokeWidth={2.3} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>{saveError}</p>
              </div>
            )}
          </div>

          <div className="adm-modal-foot">
            <button
              type="button"
              className="adm-btn adm-btn-secondary"
              onClick={requestDismiss}
              disabled={isSaving}
            >
              Batal
            </button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={isSaving}>
              {isSaving ? (
                <>
                  <span className="adm-spinner" aria-hidden="true" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save size={15} strokeWidth={2.4} aria-hidden="true" />
                  <span>Simpan Penilaian</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
