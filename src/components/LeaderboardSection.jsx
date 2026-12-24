import {
  Ban,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Crown,
  Inbox,
  Medal,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { usePublicLeaderboard } from '../hooks/usePublicLeaderboard';
import { formatAverageScore, getScoreStatusLabel } from '../utils/scoring';

function rankTone(rank) {
  if (rank === 1) return 'is-gold';
  if (rank === 2) return 'is-silver';
  if (rank === 3) return 'is-bronze';
  return 'is-plain';
}

function medalLabel(rank) {
  if (rank === 1) return 'Juara 1';
  if (rank === 2) return 'Juara 2';
  if (rank === 3) return 'Juara 3';
  return `Peringkat ${rank}`;
}

function RankBadge({ rank }) {
  if (typeof rank !== 'number' || rank < 1) {
    return (
      <span className="lb-rank is-none" title="Belum masuk peringkat">
        &mdash;
      </span>
    );
  }
  return (
    <span className={`lb-rank ${rankTone(rank)}`} title={`Peringkat #${rank}`}>
      #{rank}
    </span>
  );
}

function isValidScore(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function resolveEntryDisplay(entry) {
  const finalValue = isValidScore(entry?.finalScore)
    ? entry.finalScore
    : isValidScore(entry?.session2Score)
      ? entry.session2Score
      : null;
  const session1Value = isValidScore(entry?.session1Score) ? entry.session1Score : null;

  if (entry?.status === 'final' || (entry?.status !== 'session1' && finalValue !== null)) {
    return { status: 'final', score: finalValue, label: 'Skor Final (Sesi 2)' };
  }
  if (entry?.status === 'session1' || session1Value !== null) {
    return { status: 'session1', score: session1Value, label: 'Skor Sesi 1 (Kurasi)' };
  }
  return { status: 'unscored', score: null, label: 'Belum Dinilai' };
}

function isDisqualifiedEntry(entry) {
  return entry?.status === 'disqualified' || entry?.isDisqualified === true;
}

function StatusBadge({ status }) {
  if (status === 'disqualified') {
    return (
      <span className="lb-status is-dis">
        <Ban size={12} strokeWidth={2.6} aria-hidden="true" />
        <span>DIS</span>
      </span>
    );
  }
  const normalizedStatus =
    status === 'final' ? 'final' : status === 'session1' ? 'session1' : 'unscored';
  const Icon =
    normalizedStatus === 'final'
      ? CheckCircle2
      : normalizedStatus === 'session1'
        ? ClipboardCheck
        : Clock;
  return (
    <span className={`lb-status is-${normalizedStatus}`}>
      <Icon size={12} strokeWidth={2.6} aria-hidden="true" />
      <span>{getScoreStatusLabel(normalizedStatus)}</span>
    </span>
  );
}

function scoreText(score) {
  return isValidScore(score) ? formatAverageScore(score) : '—';
}

function PodiumCard({ entry, onOpen }) {
  if (!entry || typeof entry !== 'object') return null;
  const members = Array.isArray(entry?.members) ? entry.members : [];
  const lead = entry?.leadName || members[0] || 'Tanpa nama';
  const membersLabel = members.length > 0 ? members.join(', ') : lead;
  const rank = entry?.rank;
  const display = resolveEntryDisplay(entry);

  return (
    <li className={`lb-podium-card ${rankTone(rank)}`}>
      <div className="lb-podium-head">
        <span className="lb-podium-rank">
          <Medal size={14} strokeWidth={2.3} aria-hidden="true" />#{rank}
        </span>
        <span className="lb-podium-medal">{medalLabel(rank)}</span>
      </div>

      {onOpen ? (
        <button
          type="button"
          className="lb-podium-name lb-name-btn"
          onClick={() => onOpen(entry)}
          title={membersLabel}
        >
          {lead}
        </button>
      ) : (
        <p className="lb-podium-name" title={membersLabel}>
          {lead}
        </p>
      )}

      <p className="lb-podium-inst" title={entry?.institution || '—'}>
        <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
        <span>{entry?.institution || '—'}</span>
      </p>

      <div className="lb-podium-score">
        <p className="lb-podium-score-label">{display.label}</p>
        <p className="lb-podium-score-value">
          <strong>{scoreText(display.score)}</strong>
          <span>/ 100</span>
        </p>
      </div>

      <div className="lb-podium-badge">
        <StatusBadge status={display.status} />
      </div>
    </li>
  );
}

function LeaderboardRow({ entry, onOpen }) {
  if (!entry || typeof entry !== 'object') return null;
  const members = Array.isArray(entry?.members) ? entry.members : [];
  const lead = entry?.leadName || members[0] || 'Tanpa nama';
  const membersLabel = members.length > 0 ? members.join(', ') : lead;
  const display = resolveEntryDisplay(entry);

  return (
    <li className="lb-row">
      <RankBadge rank={entry?.rank} />

      <div className="lb-row-main">
        {onOpen ? (
          <button
            type="button"
            className="lb-row-name lb-name-btn"
            onClick={() => onOpen(entry)}
            title={membersLabel}
          >
            {lead}
          </button>
        ) : (
          <p className="lb-row-name" title={membersLabel}>
            {lead}
          </p>
        )}
        <p className="lb-row-inst" title={entry?.institution || '—'}>
          <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
          <span>{entry?.institution || '—'}</span>
        </p>
      </div>

      <div className="lb-row-meta">
        <span className="lb-row-score" title={display.label}>
          <strong>{scoreText(display.score)}</strong>
          <span>/ 100</span>
        </span>
        <StatusBadge status={display.status} />
      </div>
    </li>
  );
}

/** Teks fallback bila alasan diskualifikasi tidak tersedia dari server. */
const DEFAULT_DISQUALIFIED_REASON =
  'Karya dinyatakan didiskualifikasi (DIS) oleh panitia dan tidak masuk perhitungan peringkat.';

function DisqualifiedRow({ entry, onOpen }) {
  if (!entry || typeof entry !== 'object') return null;
  const members = Array.isArray(entry?.members) ? entry.members : [];
  const lead = entry?.leadName || members[0] || 'Tanpa nama';
  const membersLabel = members.length > 0 ? members.join(', ') : lead;
  const reason =
    typeof entry?.disqualifiedReason === 'string' ? entry.disqualifiedReason.trim() : '';
  const displayReason = reason || DEFAULT_DISQUALIFIED_REASON;

  return (
    <li className="lb-row is-dis">
      <span className="lb-rank is-dis" title="Peserta didiskualifikasi">
        &mdash;
      </span>

      <div className="lb-row-main">
        {onOpen ? (
          <button
            type="button"
            className="lb-row-name lb-name-btn"
            onClick={() => onOpen(entry)}
            title={membersLabel}
          >
            {lead}
          </button>
        ) : (
          <p className="lb-row-name" title={membersLabel}>
            {lead}
          </p>
        )}
        <p className="lb-row-inst" title={entry?.institution || '—'}>
          <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
          <span>{entry?.institution || '—'}</span>
        </p>
        <p className="lb-row-dis-reason">
          <span className="lb-row-dis-reason-label">Alasan:</span> {displayReason}
        </p>
      </div>

      <div className="lb-row-meta">
        <span className="lb-row-score" title="Didiskualifikasi">
          <strong>&mdash;</strong>
          <span>/ 100</span>
        </span>
        <StatusBadge status="disqualified" />
      </div>
    </li>
  );
}

/**
 * Leaderboard publik PADECO 2026.
 *
 * - Hanya di-render saat `published` bernilai `true` (admin mempublikasikan lewat
 *   dashboard). Sebelum itu komponen ini mengembalikan `null` sehingga tidak ada
 *   peringkat/nama peserta yang bocor ke publik.
 * - Menampilkan **Top 5** sebagai kartu podium serta daftar peserta aktif lainnya.
 *   Nomor peringkat menggunakan skor Final (Sesi 2) bila tersedia, atau skor
 *   Sesi 1 (Kurasi) bila belum ada nilai final. Hanya peserta berstatus
 *   `Belum Dinilai` atau `DIS` yang menampilkan tanda strip (`—`).
 * - Peserta berstatus **DIS** dikecualikan dari perhitungan peringkat & Top 5,
 *   lalu ditampilkan terpisah pada bagian bawah **Peserta Didiskualifikasi (DIS)**.
 * - Nama peserta dapat diklik untuk membuka modal detail karya bila tersedia di galeri.
 *
 * @param {{
 *   published?: boolean,
 *   submissions?: Array<object>,
 *   onOpenParticipant?: (submission: object) => void,
 *   onRetry?: () => void,
 * }} props
 */
export function LeaderboardSection({
  published = false,
  submissions = [],
  onOpenParticipant,
  onRetry,
}) {
  const { entries, disqualified, isLoading, loadError, retry } = usePublicLeaderboard({
    enabled: published,
  });

  if (!published) return null;

  const safeEntries = Array.isArray(entries) ? entries.filter(Boolean) : [];
  const safeDisqualifiedProp = Array.isArray(disqualified) ? disqualified.filter(Boolean) : [];
  const activeEntries = safeEntries.filter((entry) => !isDisqualifiedEntry(entry));
  const inlineDisqualified = safeEntries.filter(isDisqualifiedEntry);
  const disSeen = new Set();
  const disqualifiedEntries = [...safeDisqualifiedProp, ...inlineDisqualified].filter((entry) => {
    const key = entry?.submissionId;
    if (key) {
      if (disSeen.has(key)) return false;
      disSeen.add(key);
    }
    return true;
  });

  const list = Array.isArray(submissions) ? submissions.filter(Boolean) : [];
  const handleRetry = typeof onRetry === 'function' ? onRetry : retry;
  const canLink = typeof onOpenParticipant === 'function' && list.length > 0;
  const openEntry = canLink
    ? (entry) => {
      const target = list.find((item) => item?.id === entry?.submissionId);
      if (target) onOpenParticipant(target);
    }
    : null;

  const ranked = activeEntries.filter((entry) => typeof entry?.rank === 'number' && entry.rank >= 1);
  const hasFinalEntries = activeEntries.some((entry) => resolveEntryDisplay(entry).status === 'final');
  const topEntries = ranked.slice(0, 5);
  const topIds = new Set(topEntries.map((entry) => entry?.submissionId));
  const restEntries = activeEntries.filter((entry) => !topIds.has(entry?.submissionId));
  const totalCount = activeEntries.length + disqualifiedEntries.length;

  return (
    <section id="leaderboard" className="leaderboard-section" aria-labelledby="leaderboard-title">
      <div className="container-wide relative">
        <div className="lb-head" data-reveal>
          <div className="max-w-[720px]">
            <p className="eyebrow">
              <Trophy size={13} strokeWidth={2.4} aria-hidden="true" />
              Leaderboard PADECO 2026
            </p>
            <h2 id="leaderboard-title" className="section-title">
              Peringkat &amp; rekap hasil peserta.
            </h2>
            <p className="section-lead mt-4 max-w-[560px]">
              Peringkat diurutkan berdasarkan skor final Sesi 2 (atau skor Sesi 1 Kurasi sementara
              bila belum ada nilai final) dengan tie-breaker deterministik (skor Demonstrasi Live
              &amp; Eksekusi Agen AI, lalu waktu unggah paling awal). Peserta berstatus{' '}
              <strong>DIS</strong> ditampilkan terpisah dan tidak memengaruhi peringkat.
            </p>
          </div>

          <div className="lb-head-badge">
            <span className="lb-head-badge-icon" aria-hidden="true">
              <Crown size={19} strokeWidth={2.2} />
            </span>
            <div>
              <p className="lb-head-badge-label">Total peserta</p>
              <p className="lb-head-badge-value">
                {totalCount} karya
                {disqualifiedEntries.length > 0 && (
                  <span className="lb-head-badge-sub"> ({disqualifiedEntries.length} DIS)</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="lb-state" role="status" aria-live="polite">
            <span className="lb-spinner" aria-hidden="true" />
            <p>Memuat leaderboard...</p>
          </div>
        ) : loadError ? (
          <div className="lb-state is-error" role="alert">
            <span className="lb-state-icon" aria-hidden="true">
              <RefreshCw size={24} strokeWidth={2} />
            </span>
            <h3>Gagal memuat leaderboard</h3>
            <p>{loadError}</p>
            {typeof handleRetry === 'function' && (
              <button type="button" className="btn btn-primary btn-compact" onClick={handleRetry}>
                <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>Coba lagi</span>
              </button>
            )}
          </div>
        ) : totalCount === 0 ? (
          <div className="lb-state" role="status">
            <span className="lb-state-icon" aria-hidden="true">
              <Inbox size={24} strokeWidth={2} />
            </span>
            <h3>Belum ada peserta di leaderboard</h3>
            <p>Peringkat akan tampil setelah karya peserta masuk dan dinilai oleh dewan juri.</p>
          </div>
        ) : (
          <>

            {topEntries.length > 0 && (
              <div className="lb-top" data-reveal>
                <h3 className="lb-top-title">
                  <Crown size={15} strokeWidth={2.3} aria-hidden="true" />
                  {hasFinalEntries
                    ? 'Top 5 Peserta Terbaik'
                    : 'Top 5 Sementara (Sesi 1 — Kurasi)'}
                </h3>
                <ol className="lb-podium">
                  {topEntries.map((entry, index) => (
                    <PodiumCard
                      key={entry?.submissionId || `top-${index}`}
                      entry={entry}
                      onOpen={openEntry}
                    />
                  ))}
                </ol>
              </div>
            )}

            {restEntries.length > 0 && (
              <div className="lb-rest" data-reveal>
                <h3 className="lb-rest-title">Peringkat Peserta Lainnya</h3>
                <ul className="lb-list">
                  {restEntries.map((entry, index) => (
                    <LeaderboardRow
                      key={entry?.submissionId || `row-${index}`}
                      entry={entry}
                      onOpen={openEntry}
                    />
                  ))}
                </ul>
              </div>
            )}

            {disqualifiedEntries.length > 0 && (
              <div className="lb-dis" data-reveal>
                <h3 className="lb-dis-title">
                  <Ban size={15} strokeWidth={2.3} aria-hidden="true" />
                  Peserta Didiskualifikasi (DIS)
                </h3>
                <ul className="lb-list">
                  {disqualifiedEntries.map((entry, index) => (
                    <DisqualifiedRow
                      key={entry?.submissionId || `dis-${index}`}
                      entry={entry}
                      onOpen={openEntry}
                    />
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

