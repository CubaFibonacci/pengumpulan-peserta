import { ArrowUpRight, Building2, CalendarDays, Eye, Play, Star } from 'lucide-react';
import { YouTubeIcon } from './BrandIcons';
import { YouTubeThumbnail } from './YouTubeThumbnail';
import { formatDateId, isWithinLastDay } from '../utils/format';
import { getInitials } from '../utils/members';
import { calculateScoreSummary, formatAverageScore, getScoreTone } from '../utils/scoring';

/**
 * Kartu karya peserta. Mendukung tampilan grid dan daftar (list).
 * Klik pratinjau video, nama peserta, atau tombol Detail akan membuka modal
 * detail peserta (berisi pemutar video, status penilaian, dan skor juri).
 *
 * @param {{
 *   submission: object,
 *   score?: object | null,
 *   viewMode?: 'grid' | 'list',
 *   onOpen: (submission: object) => void,
 *   highlighted?: boolean
 * }} props
 */
export function SubmissionCard({
  submission,
  score = null,
  viewMode = 'grid',
  onOpen,
  highlighted = false,
}) {
  const { members, institution, youtubeId, youtubeUrl, createdAt, isDemo } = submission;
  const [primaryName, ...otherNames] = members;
  const isNew = !isDemo && isWithinLastDay(createdAt);
  const namesLabel = members.join(', ');
  const summary = score ? calculateScoreSummary(score.scores) : null;

  const badge = isDemo
    ? { className: 'is-demo', label: 'Contoh' }
    : isNew
      ? { className: 'is-new', label: 'Baru' }
      : null;

  return (
    <article
      data-submission-id={submission.id}
      className={`submission-card ${viewMode === 'list' ? 'is-list' : 'is-grid'} ${
        highlighted ? 'is-highlighted' : ''
      }`}
    >
      <div className="card-media">
        <button
          type="button"
          className="card-media-btn"
          onClick={() => onOpen(submission)}
          aria-label={`Lihat detail karya ${namesLabel}`}
        >
          <YouTubeThumbnail key={youtubeId} videoId={youtubeId} className="card-thumb" />
          <span className="card-shade" aria-hidden="true" />

          {badge && (
            <span className={`card-badge ${badge.className}`}>
              {badge.className === 'is-new' && <span className="card-badge-dot" aria-hidden="true" />}
              {badge.label}
            </span>
          )}

          <span className="card-play" aria-hidden="true">
            <Play size={20} fill="currentColor" strokeWidth={0} />
          </span>
          <span className="card-watch-hint" aria-hidden="true">
            Lihat detail karya
          </span>
        </button>

        {summary && (
          <span
            className={`card-score-chip is-${getScoreTone(summary.average)}`}
            role="img"
            aria-label={`Rata-rata skor ${formatAverageScore(summary.average)} dari 100`}
          >
            <Star size={11} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            <span>{formatAverageScore(summary.average)}</span>
          </span>
        )}
      </div>

      <div className="card-body">
        <div>
          <div className="flex items-start gap-3">
            <div className="avatar-stack shrink-0" aria-hidden="true">
              {members.slice(0, 3).map((name, index) => (
                <span key={`${name}-${index}`} className={`avatar avatar-tone-${index % 4}`}>
                  {getInitials(name)}
                </span>
              ))}
              {members.length > 3 && (
                <span className="avatar avatar-more">+{members.length - 3}</span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="card-title">
                <button
                  type="button"
                  className="card-title-btn"
                  onClick={() => onOpen(submission)}
                  aria-label={`Lihat detail karya ${primaryName}`}
                >
                  {primaryName}
                </button>
              </h3>
              {otherNames.length > 0 ? (
                <p className="card-members">{otherNames.join(' · ')}</p>
              ) : (
                <p className="card-members">Karya individu</p>
              )}
            </div>
          </div>

          <p className="card-institution" title={institution}>
            <span className="card-institution-icon" aria-hidden="true">
              <Building2 size={14} strokeWidth={2.2} />
            </span>
            <span className="min-w-0 break-words">{institution}</span>
          </p>
        </div>

        <div className="card-footer">
          <span className="card-date">
            <CalendarDays size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>{formatDateId(createdAt)}</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="card-btn-play"
              onClick={() => onOpen(submission)}
              aria-label={`Lihat detail karya ${namesLabel}`}
            >
              <Eye size={13} strokeWidth={2.4} aria-hidden="true" />
              <span>Detail</span>
            </button>

            <a
              href={youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="card-btn-yt"
              aria-label={`Buka video karya ${namesLabel} di YouTube (tab baru)`}
            >
              <YouTubeIcon size={15} strokeWidth={2.1} />
              <span>YouTube</span>
              <ArrowUpRight size={13} strokeWidth={2.5} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
