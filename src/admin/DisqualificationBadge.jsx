import { Ban } from 'lucide-react';
import {
  DISQUALIFICATION_LABEL,
  DISQUALIFICATION_SHORT_LABEL,
} from './disqualifyReasons';

/**
 * Badge **DIDISKUALIFIKASI (DIS)** yang konsisten di daftar karya, penilaian,
 * leaderboard, dan modal evaluasi. `title`/tooltip menampilkan alasan (bila ada)
 * sehingga keputusan juri tetap transparan saat audit.
 *
 * @param {{ reason?: string | null, compact?: boolean, className?: string }} props
 */
export function DisqualificationBadge({ reason = null, compact = false, className = '' }) {
  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
  const label = compact ? DISQUALIFICATION_SHORT_LABEL : DISQUALIFICATION_LABEL;
  const title = trimmedReason
    ? `${DISQUALIFICATION_LABEL} — Alasan: ${trimmedReason}`
    : `${DISQUALIFICATION_LABEL} (peserta dikecualikan dari peringkat)`;

  return (
    <span
      className={`adm-dis-badge ${compact ? 'is-compact' : ''} ${className}`.trim()}
      role="img"
      aria-label={title}
      title={title}
    >
      <Ban size={12} strokeWidth={2.7} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
