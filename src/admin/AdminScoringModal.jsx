import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Ban,
  Building2,
  CheckCircle2,
  ClipboardPen,
  GitBranch,
  Globe,
  MessageSquareText,
  Save,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { YouTubeIcon } from '../components/BrandIcons';
import { YouTubeThumbnail } from '../components/YouTubeThumbnail';
import { DisqualificationBadge } from './DisqualificationBadge';
import {
  DISQUALIFICATION_LABEL,
  DISQUALIFY_QUICK_REASONS,
  DISQUALIFY_REASON_MIN_LENGTH,
} from './disqualifyReasons';
import { formatDateTimeId } from '../utils/format';
import {
  calculateFinalScore,
  calculateSession1Score,
  createSessionDraft,
  formatAverageScore,
  formatScoreNumber,
  getScoreStatus,
  normalizeScoreRecord,
  parseCriterionScore,
  SESSION1_CRITERIA,
  SESSION2_CRITERIA,
  SCORE_MAX,
  SCORE_MIN,
  SCORE_NOTE_MAX_LENGTH,
  summarizeSessionDraft,
  validateSessionDraft,
} from '../utils/scoring';
import { useModalTransition } from '../hooks/useModalTransition';
import { useDialogFocusTrap } from './useDialogFocusTrap';

const SHARED_SESSION_KEYS = ['liveDemo', 'functionality', 'uiux'];

function buildTouched(criteria) {
  const touched = {};
  criteria.forEach((criterion) => {
    touched[criterion.key] = true;
  });
  touched.note = true;
  return touched;
}

function getStatusActionLabel(status) {
  if (status === 'final') return 'Edit Nilai';
  if (status === 'session1') return 'Lanjut Nilai';
  return 'Beri Nilai';
}

/**
 * Modal penilaian juri 2 sesi:
 * - Sesi 1 (Kurasi): 3 kriteria berbobot 60%.
 * - Sesi 2 (Final): 5 kriteria berbobot 100%; 3 kriteria bersama di-prefill dari
 *   Sesi 1 selama Sesi 2 belum tersimpan dan field belum diubah manual.
 *
 * @param {{
 *   submission: object,
 *   score?: object | null,
 *   onClose: () => void,
 *   onSave: (payload: { session: 1 | 2, scores: Record<string, number>, note: string }) => Promise<object>
 * }} props
 */
export function AdminScoringModal({
  submission,
  score = null,
  onClose,
  onSave,
  onDisqualify,
  onReinstate,
}) {
  const record = normalizeScoreRecord(score);
  const status = getScoreStatus(record);
  const hasSavedSession2 = Boolean(record?.session2);
  const isDisqualified = submission.isDisqualified === true;

  // Alur diskualifikasi inline (tanpa overlay bertumpuk): 'idle' | 'reason' | 'reinstate'.
  const [disStatus, setDisStatus] = useState('idle');
  const [disReason, setDisReason] = useState('');
  const [disBusy, setDisBusy] = useState(false);
  const [disError, setDisError] = useState('');

  const [activeSession, setActiveSession] = useState(() => (hasSavedSession2 ? 2 : 1));
  const [drafts, setDrafts] = useState(() => ({
    1: createSessionDraft(record?.session1 ?? null, 1),
    2: createSessionDraft(record?.session2 ?? null, 2, record?.session1 ?? null),
  }));
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const panelRef = useRef(null);
  const firstInputRef = useRef(null);
  const inputRefs = useRef({});
  const noteRef = useRef(null);
  const canCloseRef = useRef(true);
  const manualOverridesRef = useRef({
    liveDemo: false,
    functionality: false,
    uiux: false,
  });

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

  const activeCriteria = activeSession === 1 ? SESSION1_CRITERIA : SESSION2_CRITERIA;
  const activeDraft = drafts[activeSession];
  const summary = useMemo(
    () => summarizeSessionDraft(activeDraft, activeSession),
    [activeDraft, activeSession],
  );

  const noteLength = activeDraft.note.length;
  const noteError = touched.note ? errors.note : '';
  const progressPercent =
    summary.maxWeight > 0
      ? Math.max(0, Math.min(100, Math.round((summary.weighted / summary.maxWeight) * 100)))
      : 0;

  const updateDraftField = (key, value) => {
    setDrafts((previous) => {
      const next = {
        ...previous,
        [activeSession]: {
          ...previous[activeSession],
          [key]: value,
        },
      };

      // Prefill live Sesi 2 dari Sesi 1 selama Sesi 2 belum tersimpan dan
      // kriteria bersama belum diubah manual oleh admin di tab Sesi 2.
      if (
        activeSession === 1 &&
        !hasSavedSession2 &&
        key !== 'note' &&
        SHARED_SESSION_KEYS.includes(key) &&
        !manualOverridesRef.current[key]
      ) {
        next[2] = { ...previous[2], [key]: value };
      }

      return next;
    });

    if (activeSession === 2 && SHARED_SESSION_KEYS.includes(key)) {
      manualOverridesRef.current[key] = true;
    }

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
      [key]: parseCriterionScore(activeDraft[key]).error,
    }));
  };

  const handleSliderChange = (key) => (event) => {
    updateDraftField(key, event.target.value);
    if (touched[key]) {
      setErrors((previous) => ({ ...previous, [key]: '' }));
    }
  };

  const handleSessionChange = (session) => {
    if (isSaving || session === activeSession) return;
    setActiveSession(session);
    setTouched({});
    setErrors({});
    setSaveError('');
  };

  const focusFirstInvalid = (fieldErrors) => {
    const firstCriterion = activeCriteria.find((item) => fieldErrors[item.key]);
    if (firstCriterion) {
      inputRefs.current[firstCriterion.key]?.focus();
    } else if (fieldErrors.note) {
      noteRef.current?.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const result = validateSessionDraft(activeDraft, activeSession);
    setTouched(buildTouched(activeCriteria));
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
        setTouched(buildTouched(activeCriteria));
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

  const openDisqualify = () => {
    setDisStatus('reason');
    setDisReason('');
    setDisError('');
  };

  const cancelDis = () => {
    if (disBusy) return;
    setDisStatus('idle');
    setDisError('');
  };

  const submitDisqualify = async () => {
    if (disBusy) return;
    const trimmed = disReason.trim();
    if (trimmed.length < DISQUALIFY_REASON_MIN_LENGTH) {
      setDisError(`Alasan diskualifikasi minimal ${DISQUALIFY_REASON_MIN_LENGTH} karakter.`);
      return;
    }
    setDisBusy(true);
    setDisError('');
    try {
      await onDisqualify?.(submission, trimmed);
      setDisBusy(false);
      setDisStatus('idle');
      setDisReason('');
    } catch (caught) {
      setDisBusy(false);
      const fieldError = caught?.fieldErrors?.reason;
      if (fieldError) setDisError(fieldError);
      // Error lain sudah ditampilkan sebagai toast oleh pemanggil.
    }
  };

  const submitReinstate = async () => {
    if (disBusy) return;
    setDisBusy(true);
    setDisError('');
    try {
      await onReinstate?.(submission);
      setDisBusy(false);
      setDisStatus('idle');
    } catch (caught) {
      setDisBusy(false);
      const fieldError = caught?.fieldErrors?.reason;
      if (fieldError) setDisError(fieldError);
    }
  };

  const lead = submission.members[0];
  const otherMembers = submission.members.slice(1);
  const session1Score = record?.session1
    ? calculateSession1Score(record.session1.scores)
    : null;
  const finalScore = record?.session2 ? calculateFinalScore(record.session2.scores) : null;
  const noteFieldId = `adm-score-s${activeSession}-note`;
  const isSession1 = activeSession === 1;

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
                <p className="adm-eyebrow">{getStatusActionLabel(status)}</p>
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

          <div className="adm-score-tabs" role="tablist" aria-label="Pilih sesi penilaian">
            {[1, 2].map((session) => {
              const isActive = activeSession === session;
              const isSaved = Boolean(session === 1 ? record?.session1 : record?.session2);
              const label = session === 1 ? 'Sesi 1 (Kurasi)' : 'Sesi 2 (Final)';
              return (
                <button
                  key={session}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`adm-score-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleSessionChange(session)}
                  disabled={isSaving}
                >
                  <span>{label}</span>
                  {isSaved && (
                    <CheckCircle2
                      size={14}
                      strokeWidth={2.5}
                      aria-label="Sudah tersimpan"
                      className="adm-score-tab-check"
                    />
                  )}
                </button>
              );
            })}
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
                {record?.updatedAt && (
                  <p className="adm-score-work-meta">
                    Penilaian terakhir: {formatDateTimeId(record.updatedAt)}
                    {finalScore !== null
                      ? ` · Final ${formatAverageScore(finalScore)}/100`
                      : session1Score !== null
                        ? ` · Sesi 1 ${formatAverageScore(session1Score)}/100`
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

            {/* Status & aksi diskualifikasi peserta (DIS) */}
            <div className={`adm-dis-panel ${isDisqualified ? 'is-dis' : ''}`}>
              <div className="adm-dis-panel-head">
                <span className="adm-dis-panel-icon" aria-hidden="true">
                  <Ban size={16} strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <p className="adm-dis-panel-title">
                    {isDisqualified ? DISQUALIFICATION_LABEL : 'Status peserta: Aktif'}
                  </p>
                  <p className="adm-dis-panel-text">
                    {isDisqualified
                      ? `Alasan: ${submission.disqualifiedReason || '—'}${
                          submission.disqualifiedAt
                            ? ` · ${formatDateTimeId(submission.disqualifiedAt)}`
                            : ''
                        }`
                      : 'Tandai peserta sebagai didiskualifikasi (DIS). Peserta tidak dihitung sebagai kandidat juara, namun data karya & penilaian tetap tersimpan.'}
                  </p>
                </div>
                {isDisqualified && <DisqualificationBadge reason={submission.disqualifiedReason} />}
              </div>

              {disStatus === 'idle' && (
                <div className="adm-dis-panel-actions">
                  {isDisqualified ? (
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary adm-btn-sm"
                      onClick={() => setDisStatus('reinstate')}
                      disabled={isSaving || disBusy}
                    >
                      <Undo2 size={13} strokeWidth={2.4} aria-hidden="true" />
                      <span>Batalkan Diskualifikasi</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="adm-btn adm-btn-danger-outline adm-btn-sm"
                      onClick={openDisqualify}
                      disabled={isSaving || disBusy}
                    >
                      <Ban size={13} strokeWidth={2.4} aria-hidden="true" />
                      <span>Diskualifikasi Peserta</span>
                    </button>
                  )}
                </div>
              )}

              {disStatus === 'reason' && (
                <div className="adm-dis-editor">
                  <label htmlFor="adm-scr-dis-reason" className="adm-label">
                    Alasan diskualifikasi <span className="adm-label-optional">(wajib)</span>
                  </label>
                  <textarea
                    id="adm-scr-dis-reason"
                    rows={3}
                    maxLength={500}
                    className="adm-textarea adm-dis-textarea"
                    value={disReason}
                    onChange={(event) => {
                      setDisReason(event.target.value);
                      if (disError) setDisError('');
                    }}
                    disabled={disBusy}
                    placeholder="Tuliskan alasan diskualifikasi (mis. pelanggaran aturan periode pengerjaan 17–23 Desember 2026)..."
                  />
                  <div className="adm-dis-quick">
                    <span className="adm-dis-quick-label">Isian cepat:</span>
                    <div className="adm-dis-quick-list">
                      {DISQUALIFY_QUICK_REASONS.map((option) => (
                        <button
                          key={option}
                          type="button"
                          className="adm-dis-quick-btn"
                          onClick={() => {
                            setDisReason(option);
                            setDisError('');
                          }}
                          disabled={disBusy}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>
                  {disError && (
                    <p className="adm-error" role="alert">
                      <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                      <span>{disError}</span>
                    </p>
                  )}
                  <div className="adm-dis-editor-actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary adm-btn-sm"
                      onClick={cancelDis}
                      disabled={disBusy}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-danger adm-btn-sm"
                      onClick={submitDisqualify}
                      disabled={disBusy || disReason.trim().length < DISQUALIFY_REASON_MIN_LENGTH}
                    >
                      {disBusy ? (
                        <>
                          <span className="adm-spinner" aria-hidden="true" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <>
                          <Ban size={13} strokeWidth={2.5} aria-hidden="true" />
                          <span>Tandai Didiskualifikasi</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {disStatus === 'reinstate' && (
                <div className="adm-dis-editor">
                  <p className="adm-dis-panel-text">
                    Batalkan diskualifikasi ini? Peserta akan kembali berstatus aktif dan dihitung
                    sebagai kandidat juara pada Leaderboard.
                  </p>
                  {disError && (
                    <p className="adm-error" role="alert">
                      <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                      <span>{disError}</span>
                    </p>
                  )}
                  <div className="adm-dis-editor-actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary adm-btn-sm"
                      onClick={cancelDis}
                      disabled={disBusy}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-primary adm-btn-sm"
                      onClick={submitReinstate}
                      disabled={disBusy}
                    >
                      {disBusy ? (
                        <>
                          <span className="adm-spinner" aria-hidden="true" />
                          <span>Memulihkan...</span>
                        </>
                      ) : (
                        <>
                          <Undo2 size={13} strokeWidth={2.5} aria-hidden="true" />
                          <span>Ya, Pulihkan</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Kriteria penilaian sesuai sesi aktif */}
            <div className="adm-score-criteria">
              {activeCriteria.map((criterion, index) => {
                const parsed = parseCriterionScore(activeDraft[criterion.key]);
                const sliderValue = parsed.error ? SCORE_MIN : parsed.value;
                const fieldError = touched[criterion.key] ? errors[criterion.key] : '';
                const inputId = `adm-score-s${activeSession}-${criterion.key}`;
                const errorId = `${inputId}-error`;

                return (
                  <div
                    key={`${activeSession}-${criterion.key}`}
                    className={`adm-score-field ${fieldError ? 'has-error' : ''}`}
                  >
                    <div className="adm-score-field-head">
                      <div className="min-w-0">
                        <label htmlFor={inputId} className="adm-score-field-label">
                          <span className="adm-score-num" aria-hidden="true">
                            {index + 1}
                          </span>
                          <span>{criterion.label}</span>
                          <span className="adm-score-weight">{criterion.weight}%</span>
                        </label>
                        <p className="adm-score-field-desc">
                          {criterion.description}
                          {SHARED_SESSION_KEYS.includes(criterion.key) && !isSession1
                            ? ' Nilai awal mengikuti Sesi 1, dapat diubah manual.'
                            : ''}
                        </p>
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
                          value={activeDraft[criterion.key]}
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

            {/* Ringkasan berbobot real-time */}
            <div className="adm-score-summary" aria-label="Ringkasan nilai sementara">
              <div className="adm-score-summary-main">
                <span className="adm-score-summary-icon" aria-hidden="true">
                  <Sparkles size={17} strokeWidth={2.2} />
                </span>
                <div className="adm-score-summary-block">
                  <p className="adm-score-summary-label">
                    {isSession1 ? 'Total Berbobot Sesi 1' : 'Total Berbobot Sesi 2'}
                  </p>
                  <p className="adm-score-summary-value">
                    <span data-score-total data-score-weighted>
                      {formatScoreNumber(summary.weighted)}
                    </span>
                    <span className="adm-score-summary-unit"> / {summary.maxWeight}</span>
                  </p>
                </div>
                <span className="adm-score-summary-divider" aria-hidden="true" />
                <div className="adm-score-summary-block">
                  <p className="adm-score-summary-label">
                    {isSession1 ? 'Skor Sesi 1' : 'Skor Akhir (Sesi 2)'}
                  </p>
                  <p className="adm-score-summary-value">
                    <span data-score-average data-score-session={activeSession}>
                      {summary.isComplete ? formatAverageScore(summary.score) : '—'}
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
                  ? `Total berbobot (maks. ${summary.maxWeight}) dan skor skala 100 dihitung otomatis dari ${summary.criteriaCount} kriteria.`
                  : `${summary.completed} dari ${summary.criteriaCount} kriteria terisi — lengkapi semua kriteria untuk melihat skor ${isSession1 ? 'Sesi 1' : 'akhir'}.`}
              </p>
            </div>

            {/* Catatan / feedback juri per sesi */}
            <div className={`adm-field adm-score-note-field ${noteError ? 'has-error' : ''}`}>
              <div className="adm-label-row">
                <label htmlFor={noteFieldId} className="adm-label">
                  <MessageSquareText
                    size={15}
                    strokeWidth={2.2}
                    className="mr-1.5 inline-block align-[-2px]"
                    aria-hidden="true"
                  />
                  {isSession1 ? 'Catatan Internal Sesi 1 (Kurasi)' : 'Catatan / Feedback Juri Sesi 2'}{' '}
                  <span className="adm-label-optional">(opsional)</span>
                </label>
                <span
                  className={`adm-label-meta ${noteLength > SCORE_NOTE_MAX_LENGTH ? 'is-over' : ''}`}
                >
                  {noteLength}/{SCORE_NOTE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id={noteFieldId}
                ref={noteRef}
                name="scoreNote"
                rows={3}
                maxLength={SCORE_NOTE_MAX_LENGTH}
                value={activeDraft.note}
                onChange={(event) => updateDraftField('note', event.target.value)}
                onBlur={() => setTouched((previous) => ({ ...previous, note: true }))}
                disabled={isSaving}
                placeholder={
                  isSession1
                    ? 'Catatan internal kurasi untuk tim ini (tidak tampil ke publik)...'
                    : 'Tuliskan apresiasi, masukan, atau saran perbaikan untuk tim ini...'
                }
                className="adm-textarea adm-score-note"
                aria-invalid={Boolean(noteError)}
                aria-describedby={
                  noteError ? `${noteFieldId}-error` : `${noteFieldId}-help`
                }
              />
              {noteError && (
                <p id={`${noteFieldId}-error`} className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{noteError}</span>
                </p>
              )}
              <p id={`${noteFieldId}-help`} className="adm-helper">
                {isSession1
                  ? 'Catatan Sesi 1 bersifat internal untuk juri/admin dan tidak ditampilkan di galeri publik.'
                  : 'Catatan Sesi 2 akan ditampilkan di modal detail peserta pada galeri publik. Kosongkan bila tidak ada catatan tambahan.'}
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
                  <span>{isSession1 ? 'Simpan Sesi 1 (Kurasi)' : 'Simpan Sesi 2 (Final)'}</span>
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
