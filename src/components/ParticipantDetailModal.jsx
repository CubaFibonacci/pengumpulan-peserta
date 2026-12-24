import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Ban,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Hourglass,
  GitBranch,
  Globe,
  Link2,
  MessageSquareQuote,
  X,
} from 'lucide-react';
import { useModalTransition } from '../hooks/useModalTransition';
import { fetchPublicScore } from '../services/submissionService';
import { formatDateId, formatDateTimeId } from '../utils/format';
import {
  calculateFinalScore,
  calculateSession1Score,
  calculateWeightedScore,
  formatAverageScore,
  getPublicFinalScores,
  getPublicScoreStatus,
  getScoreStatusLabel,
  getScoreTone,
  SESSION1_CRITERIA,
  SESSION2_CRITERIA,
  SCORE_MAX,
  SCORE_MIN,
} from '../utils/scoring';
import { buildParticipantHash } from '../utils/slug';
import { YouTubeIcon } from './BrandIcons';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/** Teks fallback alasan DIS bila server tidak mengirim `disqualifiedReason`. */
const DEFAULT_DISQUALIFIED_REASON =
  'Karya dinyatakan didiskualifikasi (DIS) oleh panitia dan tidak masuk perhitungan peringkat.';

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Izin clipboard ditolak atau konteks tidak aman — coba fallback di bawah.
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const succeeded = document.execCommand('copy');
    document.body.removeChild(area);
    return succeeded;
  } catch {
    return false;
  }
}

function clampPercent(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

/**
 * Modal detail karya peserta di galeri publik: video YouTube, identitas tim,
 * status penilaian, rincian skor lima kriteria, total/rata-rata, serta catatan
 * juri. Mendukung tautan langsung `#peserta-slug` dan ditutup lewat tombol X,
 * klik backdrop, atau Escape dengan animasi keluar.
 *
 * @param {{
 *   submission: object,
 *   score?: object | null,
 *   submissions?: Array<object>,
 *   onClose: () => void
 * }} props
 */
export function ParticipantDetailModal({
  submission,
  score = null,
  submissions = [],
  onClose,
}) {
  const panelRef = useRef(null);
  const closeButtonRef = useRef(null);
  const copyTimerRef = useRef(null);
  const { isClosing, requestClose } = useModalTransition(onClose);
  const [copyStatus, setCopyStatus] = useState('idle');

  const {
    members = [],
    institution = '',
    youtubeId,
    youtubeUrl,
    githubUrl = null,
    deploymentUrl = null,
    disqualifiedReason = null,
    createdAt,
  } = submission;
  const [primaryName, ...otherNames] = members;
  const namesLabel = members.join(', ');
  const isDisqualified = submission.isDisqualified === true;
  const disqualifiedReasonText =
    typeof disqualifiedReason === 'string' ? disqualifiedReason.trim() : '';

  // Muat detail penilaian publik karya ini dari server agar status tiga kondisi
  // (Belum Dinilai / Sesi 1 Selesai / Final Selesai) selalu benar — termasuk saat
  // baru Sesi 1 (Kurasi) yang terisi dan skor final Sesi 2 belum ada.
  const [detail, setDetail] = useState(null);
  const [isScoreLoading, setIsScoreLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    fetchPublicScore(submission.id)
      .then((data) => {
        if (!cancelled) setDetail(data ?? null);
      })
      .catch((error) => {
        if (cancelled || error?.name === 'AbortError') return;
        console.error('[PADECO] Gagal memuat detail penilaian karya:', error);
      })
      .finally(() => {
        if (!cancelled) setIsScoreLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [submission.id]);

  // Utamakan detail dari server (memuat status + Sesi 1), fallback ke skor dari daftar galeri.
  const scoreRecord = detail ?? score ?? null;
  const scoreStatus = getPublicScoreStatus(scoreRecord);
  const isStatusUnknown = isScoreLoading && !scoreRecord;

  const finalScores = getPublicFinalScores(scoreRecord);
  const finalScore = finalScores ? calculateFinalScore(finalScores) : null;
  const weightedSummary = finalScores
    ? calculateWeightedScore(finalScores, SESSION2_CRITERIA)
    : null;
  const isFinal = scoreStatus === 'final' && finalScore !== null && weightedSummary !== null;

  const session1 = scoreRecord?.session1 ?? null;
  const session1Score = session1 ? calculateSession1Score(session1.scores) : null;
  const isSession1Done = !isFinal && session1Score !== null;

  const displayStatus = isFinal ? 'final' : isSession1Done ? 'session1' : 'unscored';
  const statusLabel = getScoreStatusLabel(displayStatus);
  const statusTone =
    displayStatus === 'final'
      ? 'is-scored'
      : displayStatus === 'session1'
        ? 'is-session1'
        : 'is-unscored';
  const StatusIcon =
    displayStatus === 'final' ? CheckCircle2 : displayStatus === 'session1' ? ClipboardCheck : Clock;

  const finalUpdatedAt = scoreRecord?.session2?.updatedAt ?? scoreRecord?.updatedAt ?? null;
  const finalNoteSource = scoreRecord?.session2?.note ?? scoreRecord?.note;
  const note = isFinal && typeof finalNoteSource === 'string' ? finalNoteSource.trim() : '';

  // Kunci scroll halaman, kunci fokus di dalam dialog, dan pulihkan fokus saat ditutup.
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

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    },
    [],
  );

  const handleCopyLink = async () => {
    const baseUrl = window.location.href.split('#')[0];
    const shareUrl = `${baseUrl}${buildParticipantHash(submission, submissions)}`;
    const succeeded = await copyTextToClipboard(shareUrl);
    setCopyStatus(succeeded ? 'copied' : 'error');

    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopyStatus('idle');
    }, 2600);
  };

  const embedUrl = `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1&playsinline=1`;

  return createPortal(
    <div
      className={`pdm-overlay ${isClosing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={panelRef}
        className="pdm-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdm-title"
      >
        <header className="pdm-head">
          <div className="pdm-head-main">
            <p className="pdm-kicker">
              <span className="pdm-kicker-dot" aria-hidden="true" />
              Detail Karya Peserta
            </p>
            <h2 id="pdm-title" className="pdm-title">
              {primaryName}
            </h2>
            {otherNames.length > 0 ? (
              <p className="pdm-members">{otherNames.join(' · ')}</p>
            ) : (
              <p className="pdm-members">Karya individu</p>
            )}

            <div className="pdm-meta">
              <span className="pdm-meta-item">
                <Building2 size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>{institution}</span>
              </span>
              <span className="pdm-meta-item">
                <CalendarDays size={13} strokeWidth={2.2} aria-hidden="true" />
                <span>Diunggah {formatDateId(createdAt)}</span>
              </span>
            </div>
          </div>

          <div className="pdm-head-side">
            {isDisqualified && (
              <span className="pdm-status is-dis">
                <Ban size={13} strokeWidth={2.6} aria-hidden="true" />
                <span>DIS</span>
              </span>
            )}
            <span
              className={`pdm-status ${isStatusUnknown ? 'is-loading' : statusTone}`}
              role="status"
              aria-live="polite"
            >
              <StatusIcon size={13} strokeWidth={2.6} aria-hidden="true" />
              <span>{isStatusUnknown ? 'Memeriksa status...' : statusLabel}</span>
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              className="pdm-close"
              onClick={requestClose}
              aria-label="Tutup detail peserta"
            >
              <X size={19} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="pdm-body">
          {isDisqualified && (
            <section className="pdm-dis" role="note" aria-label="Status diskualifikasi">
              <span className="pdm-dis-icon" aria-hidden="true">
                <Ban size={18} strokeWidth={2.3} />
              </span>
              <div className="min-w-0">
                <h3 className="pdm-dis-title">Didiskualifikasi (DIS)</h3>
                <p className="pdm-dis-reason">
                  <span className="pdm-dis-reason-label">Alasan:</span>{' '}
                  {disqualifiedReasonText || DEFAULT_DISQUALIFIED_REASON}
                </p>
                <p className="pdm-dis-text">
                  Karya ini dinyatakan didiskualifikasi oleh panitia dan tidak dihitung sebagai
                  kandidat juara pada Leaderboard PADECO 2026. Data karya tetap diarsipkan untuk
                  keperluan audit.
                </p>
              </div>
            </section>
          )}

          {/* Video karya */}
          <div className="pdm-video-wrap">
            <div className="pdm-video-frame">
              <iframe
                src={embedUrl}
                title={`Video karya ${namesLabel}`}
                width="100%"
                height="100%"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  border: 0,
                  display: 'block',
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <div className="pdm-video-bar">
              <p className="pdm-video-note">
                Tonton karya langsung di sini atau buka di tab YouTube.
              </p>
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pdm-btn pdm-btn-yt"
              >
                <YouTubeIcon size={15} strokeWidth={2.1} aria-hidden="true" />
                <span>Buka di YouTube</span>
                <ArrowUpRight size={14} strokeWidth={2.5} aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Tautan karya: repository & deployment */}
          <section className="pdm-links" aria-labelledby="pdm-links-title">
            <div className="pdm-section-head">
              <div>
                <h3 id="pdm-links-title" className="pdm-section-title">
                  Tautan Karya
                </h3>
                <p className="pdm-section-sub">
                  Repositori kode dan aplikasi live yang bisa langsung dicoba.
                </p>
              </div>
            </div>

            <div className="pdm-links-list">
              <div className="pdm-link-row">
                <span className="pdm-link-icon" aria-hidden="true">
                  <GitBranch size={17} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="pdm-link-label">Repository GitHub</p>
                  {githubUrl ? (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pdm-link-url"
                    >
                      <span className="pdm-link-text">{githubUrl}</span>
                      <ArrowUpRight size={14} strokeWidth={2.5} aria-hidden="true" />
                    </a>
                  ) : (
                    <p className="pdm-link-empty">-</p>
                  )}
                </div>
              </div>

              <div className="pdm-link-row">
                <span className="pdm-link-icon" aria-hidden="true">
                  <Globe size={17} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="pdm-link-label">Deployment / Demo Live</p>
                  {deploymentUrl ? (
                    <a
                      href={deploymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pdm-link-url"
                    >
                      <span className="pdm-link-text">{deploymentUrl}</span>
                      <ArrowUpRight size={14} strokeWidth={2.5} aria-hidden="true" />
                    </a>
                  ) : (
                    <p className="pdm-link-empty">-</p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {isFinal ? (
            <section className="pdm-result" aria-labelledby="pdm-result-title">
              <div className="pdm-section-head">
                <div>
                  <h3 id="pdm-result-title" className="pdm-section-title">
                    Hasil Penilaian Juri
                  </h3>
                  <p className="pdm-section-sub">
                    Skor akhir lima kriteria berbobot penilaian final PADECO 2026.
                  </p>
                </div>
                {finalUpdatedAt && (
                  <p className="pdm-updated">
                    <CalendarClock size={13} strokeWidth={2.2} aria-hidden="true" />
                    <span>Dinilai {formatDateTimeId(finalUpdatedAt)}</span>
                  </p>
                )}
              </div>

              {/* Skor akhir berbobot */}
              <div className="pdm-summary">
                <div className="pdm-summary-main">
                  <div className="pdm-summary-block">
                    <p className="pdm-summary-label">Skor Akhir</p>
                    <p className="pdm-summary-value">
                      <strong>{formatAverageScore(finalScore)}</strong>
                      <span>/ 100</span>
                    </p>
                  </div>
                </div>
                <div className="pdm-summary-bar" aria-hidden="true">
                  <span style={{ width: `${clampPercent(finalScore)}%` }} />
                </div>
              </div>

              {/* Lima kriteria berbobot */}
              <ul className="pdm-criteria" aria-label="Rincian skor per kriteria">
                {SESSION2_CRITERIA.map((criterion, index) => {
                  const value = clampPercent(finalScores[criterion.key]);
                  const tone = getScoreTone(value);

                  return (
                    <li key={criterion.key} className="pdm-criterion">
                      <div className="pdm-criterion-head">
                        <p className="pdm-criterion-label">
                          <span className="pdm-criterion-num" aria-hidden="true">
                            {index + 1}
                          </span>
                          <span className="pdm-criterion-name">
                            <span>{criterion.label}</span>
                            <span className="pdm-criterion-weight">
                              Bobot {criterion.weight}%
                            </span>
                          </span>
                        </p>
                        <p className={`pdm-criterion-score is-${tone}`}>
                          <strong>{value}</strong>
                          <span>/100</span>
                        </p>
                      </div>
                      <div
                        className="pdm-criterion-bar"
                        role="progressbar"
                        aria-label={criterion.label}
                        aria-valuemin={SCORE_MIN}
                        aria-valuemax={SCORE_MAX}
                        aria-valuenow={value}
                        aria-valuetext={`${value} dari 100`}
                      >
                        <span className={`is-${tone}`} style={{ width: `${value}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>

              {note ? (
                <div className="pdm-note">
                  <span className="pdm-note-icon" aria-hidden="true">
                    <MessageSquareQuote size={18} strokeWidth={2.1} />
                  </span>
                  <div className="min-w-0">
                    <p className="pdm-note-title">Catatan / Feedback Juri</p>
                    <p className="pdm-note-text">{note}</p>
                  </div>
                </div>
              ) : null}
            </section>
          ) : isSession1Done ? (
            <section className="pdm-session1" aria-labelledby="pdm-session1-title">
              <div className="pdm-section-head">
                <div>
                  <h3 id="pdm-session1-title" className="pdm-section-title">
                    Penilaian Sesi 1 (Kurasi) Selesai
                  </h3>
                  <p className="pdm-section-sub">
                    Skor kurasi tiga kriteria berbobot. Karya menunggu penilaian final Sesi 2.
                  </p>
                </div>
                {session1?.updatedAt && (
                  <p className="pdm-updated">
                    <CalendarClock size={13} strokeWidth={2.2} aria-hidden="true" />
                    <span>Dinilai {formatDateTimeId(session1.updatedAt)}</span>
                  </p>
                )}
              </div>

              {/* Skor Sesi 1 */}
              <div className="pdm-summary pdm-summary-session1">
                <div className="pdm-summary-main">
                  <div className="pdm-summary-block">
                    <p className="pdm-summary-label">Skor Sesi 1</p>
                    <p className="pdm-summary-value">
                      <strong>{formatAverageScore(session1Score)}</strong>
                      <span>/ 100</span>
                    </p>
                  </div>
                </div>
                <div className="pdm-summary-bar" aria-hidden="true">
                  <span style={{ width: `${clampPercent(session1Score)}%` }} />
                </div>
              </div>

              {/* Tiga kriteria Sesi 1 */}
              <ul className="pdm-criteria" aria-label="Rincian skor Sesi 1 per kriteria">
                {SESSION1_CRITERIA.map((criterion, index) => {
                  const value = clampPercent(session1.scores[criterion.key]);
                  const tone = getScoreTone(value);

                  return (
                    <li key={criterion.key} className="pdm-criterion">
                      <div className="pdm-criterion-head">
                        <p className="pdm-criterion-label">
                          <span className="pdm-criterion-num" aria-hidden="true">
                            {index + 1}
                          </span>
                          <span className="pdm-criterion-name">
                            <span>{criterion.label}</span>
                            <span className="pdm-criterion-weight">Bobot {criterion.weight}%</span>
                          </span>
                        </p>
                        <p className={`pdm-criterion-score is-${tone}`}>
                          <strong>{value}</strong>
                          <span>/100</span>
                        </p>
                      </div>
                      <div
                        className="pdm-criterion-bar"
                        role="progressbar"
                        aria-label={criterion.label}
                        aria-valuemin={SCORE_MIN}
                        aria-valuemax={SCORE_MAX}
                        aria-valuenow={value}
                        aria-valuetext={`${value} dari 100`}
                      >
                        <span className={`is-${tone}`} style={{ width: `${value}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="pdm-session1-note">
                <Clock size={15} strokeWidth={2.2} aria-hidden="true" />
                <p>
                  Penilaian final Sesi 2 (lima kriteria berbobot penuh) beserta catatan juri akan
                  tampil di sini setelah juri menyelesaikannya.
                </p>
              </div>
            </section>
          ) : (
            <section className="pdm-unscored" aria-labelledby="pdm-unscored-title">
              <span className="pdm-unscored-icon" aria-hidden="true">
                <Hourglass size={22} strokeWidth={2.1} />
              </span>
              <div>
                <h3 id="pdm-unscored-title" className="pdm-unscored-title">
                  Belum Dinilai
                </h3>
                <p className="pdm-unscored-text">
                  Karya ini sudah masuk galeri dan belum mendapat penilaian dari dewan juri, baik
                  Sesi 1 (Kurasi) maupun final Sesi 2. Skor berbobot serta catatan juri akan tampil
                  di sini setelah penilaian dilakukan.
                </p>
              </div>
            </section>
          )}
        </div>

        <footer className="pdm-foot">
          <p className="pdm-share" role="status" aria-live="polite">
            {copyStatus === 'copied'
              ? 'Tautan peserta berhasil disalin.'
              : copyStatus === 'error'
                ? 'Gagal menyalin otomatis. Salin URL dari bilah alamat browser.'
                : 'Bagikan tautan langsung ke karya peserta ini.'}
          </p>
          <div className="pdm-foot-actions">
            <button
              type="button"
              className="pdm-btn pdm-btn-secondary"
              onClick={handleCopyLink}
            >
              {copyStatus === 'copied' ? (
                <Check size={15} strokeWidth={2.6} aria-hidden="true" />
              ) : (
                <Link2 size={15} strokeWidth={2.2} aria-hidden="true" />
              )}
              <span>{copyStatus === 'copied' ? 'Tautan Disalin' : 'Salin Tautan'}</span>
            </button>
            <button type="button" className="pdm-btn pdm-btn-primary" onClick={requestClose}>
              Tutup
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
