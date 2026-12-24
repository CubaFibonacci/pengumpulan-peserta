import { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Clock,
  FileVideo2,
  Gauge,
  GitBranch,
  Globe,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { useCountdown } from '../hooks/useCountdown';
import { VideoModal } from '../components/VideoModal';
import { YouTubeThumbnail } from '../components/YouTubeThumbnail';
import { formatDateId, padTwo } from '../utils/format';
import { formatAverageScore } from '../utils/scoring';
import {
  buildDailySeries,
  buildInstitutionRanking,
  computeAdminStats,
  formatLongDateWib,
  getGreetingId,
} from './adminAnalytics';
import { computeScoringStats } from './scoringFilters';
import { sortSubmissions } from './submissionFilters';

const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

function formatDecimal(value) {
  return numberFormatter.format(value);
}

/**
 * Halaman ringkasan dashboard admin: sambutan, statistik karya & penilaian,
 * tren 7 hari, institusi terbanyak, dan karya terbaru.
 */
export function AdminOverview({
  submissions,
  scoresById,
  isLoading,
  loadError,
  onRetry,
  onNavigate,
  onAdd,
}) {
  const [activeVideo, setActiveVideo] = useState(null);
  const now = useMemo(() => new Date(), []);
  const timeLeft = useCountdown(APP_CONFIG.deadlineIso);

  const openVideo = useCallback((submission) => setActiveVideo(submission), []);
  const closeVideo = useCallback(() => setActiveVideo(null), []);

  const stats = useMemo(() => computeAdminStats(submissions), [submissions]);
  const scoringStats = useMemo(
    () => computeScoringStats(submissions, scoresById),
    [submissions, scoresById],
  );
  const chart = useMemo(() => buildDailySeries(stats.visible, now, 7), [stats.visible, now]);
  const ranking = useMemo(() => buildInstitutionRanking(stats.visible, 5), [stats.visible]);
  const recent = useMemo(
    () => sortSubmissions(stats.visible, 'newest').slice(0, 5),
    [stats.visible],
  );

  const statCards = [
    {
      key: 'total',
      label: 'Total Karya Masuk',
      value: padTwo(scoringStats.totalWorks),
      hint: `${stats.totalNames} nama peserta · ${stats.totalInstitutions} institusi`,
      icon: FileVideo2,
      tone: 'navy',
    },
    {
      key: 'session1',
      label: 'Sesi 1 Selesai',
      value: padTwo(scoringStats.session1DoneCount),
      hint:
        scoringStats.session1DoneCount > 0
          ? `${scoringStats.session1OnlyCount} karya menunggu penilaian Sesi 2`
          : 'Belum ada karya dinilai pada Sesi 1 (Kurasi)',
      icon: ClipboardCheck,
      tone: 'blue',
    },
    {
      key: 'final',
      label: 'Final Selesai',
      value: padTwo(scoringStats.finalCount),
      hint:
        scoringStats.totalWorks > 0
          ? `${scoringStats.completionRate}% dari karya tampil sudah punya skor final`
          : 'Belum ada karya untuk dinilai',
      icon: Trophy,
      tone: 'cream',
    },
    {
      key: 'average',
      label: 'Rata-rata Skor Final',
      value:
        scoringStats.overallAverage === null
          ? '—'
          : formatAverageScore(scoringStats.overallAverage),
      hint: 'Skala 0–100 dari karya yang selesai Sesi 2 (Final)',
      icon: Gauge,
      tone: 'periwinkle',
    },
  ];

  return (
    <div className="adm-page">
      {/* Banner sambutan */}
      <section className="adm-banner" aria-labelledby="adm-welcome-title">
        <span className="adm-banner-orbit adm-banner-orbit-1" aria-hidden="true" />
        <span className="adm-banner-orbit adm-banner-orbit-2" aria-hidden="true" />

        <div className="adm-banner-content">
          <p className="adm-banner-eyebrow">
            <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
            {formatLongDateWib(now)}
          </p>
          <h1 id="adm-welcome-title" className="adm-banner-title">
            {getGreetingId(now)}, Admin. Selamat datang di panel {APP_CONFIG.eventName}.
          </h1>
          <p className="adm-banner-text">
            Pantau karya yang masuk, beri penilaian juri, rapikan data peserta, dan jaga galeri
            publik tetap mutakhir menjelang batas pengumpulan{' '}
            <strong>{APP_CONFIG.deadlineLabel}</strong>.
          </p>

          <div className="adm-banner-meta">
            <span className="adm-banner-chip">
              <CalendarClock size={13} strokeWidth={2.2} aria-hidden="true" />
              Tenggat: {APP_CONFIG.deadlineLabel}
            </span>
            {timeLeft.isExpired ? (
              <span className="adm-banner-chip is-expired">
                <Clock size={13} strokeWidth={2.2} aria-hidden="true" />
                Tenggat pengumpulan telah berakhir
              </span>
            ) : (
              <span
                className="adm-banner-chip is-live"
                role="timer"
                aria-label={`Sisa waktu pengumpulan ${timeLeft.days} hari ${timeLeft.hours} jam ${timeLeft.minutes} menit`}
              >
                <span className="adm-live-dot" aria-hidden="true" />
                {`Sisa ${timeLeft.days} hari · ${padTwo(timeLeft.hours)}:${padTwo(timeLeft.minutes)}:${padTwo(timeLeft.seconds)}`}
              </span>
            )}
          </div>

          <div className="adm-banner-actions">
            <button type="button" className="adm-btn adm-btn-cream" onClick={onAdd}>
              <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
              <span>Tambah Karya</span>
            </button>
            <button
              type="button"
              className="adm-btn adm-btn-outline-cream"
              onClick={() => onNavigate('penilaian')}
            >
              <ClipboardCheck size={15} strokeWidth={2.4} aria-hidden="true" />
              <span>Beri Penilaian</span>
            </button>
            <button
              type="button"
              className="adm-btn adm-btn-outline-cream"
              onClick={() => onNavigate('karya')}
            >
              <span>Kelola Semua Karya</span>
              <ArrowRight size={15} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="adm-banner-art" aria-hidden="true">
          <span className="adm-banner-ring" />
          <span className="adm-banner-logo">
            <img src="/logo-padeco.png" alt="" width="96" height="96" />
          </span>
          <span className="adm-banner-tag">
            <span className="adm-live-dot" />
            Panel Admin
          </span>
        </div>
      </section>

      {isLoading ? (
        <div className="adm-card adm-loading" role="status">
          <span className="adm-spinner" aria-hidden="true" />
          <span>Memuat ringkasan karya...</span>
        </div>
      ) : loadError ? (
        <div className="adm-card adm-empty" role="alert">
          <span className="adm-empty-icon" aria-hidden="true">
            <RefreshCw size={24} strokeWidth={2} />
          </span>
          <h2>Gagal memuat data karya</h2>
          <p>{loadError}</p>
          <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={onRetry}>
            <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
            <span>Coba lagi</span>
          </button>
        </div>
      ) : (
        <>
          {/* Statistik utama */}
          <div className="adm-stats" aria-label="Statistik karya dan penilaian">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <article key={card.key} className="adm-stat">
                  <span className={`adm-stat-icon is-${card.tone}`} aria-hidden="true">
                    <Icon size={20} strokeWidth={2.1} />
                  </span>
                  <p className="adm-stat-value">{card.value}</p>
                  <p className="adm-stat-label">{card.label}</p>
                  <p className="adm-stat-hint">{card.hint}</p>
                </article>
              );
            })}
          </div>

          {/* Grafik & institusi */}
          <div className="adm-overview-grid">
            <section className="adm-card adm-card-pad" aria-labelledby="adm-chart-title">
              <div className="adm-card-head">
                <div>
                  <h2 id="adm-chart-title" className="adm-card-title">
                    Tren Pengumpulan
                  </h2>
                  <p className="adm-card-sub">
                    Jumlah karya yang masuk dalam 7 hari terakhir (WIB).
                  </p>
                </div>
                <span className="adm-card-badge">
                  <CalendarDays size={12} strokeWidth={2.3} aria-hidden="true" />
                  {chart.rangeLabel}
                </span>
              </div>

              <div
                className="adm-chart"
                role="group"
                aria-label={`Grafik pengumpulan karya 7 hari terakhir, total ${chart.total} karya`}
              >
                {chart.days.map((day, index) => {
                  const heightPercent =
                    chart.max > 0 && day.count > 0
                      ? Math.max(9, Math.round((day.count / chart.max) * 100))
                      : 0;

                  return (
                    <div
                      key={day.key}
                      className={`adm-chart-col ${day.isToday ? 'is-today' : ''}`}
                      role="img"
                      aria-label={`${day.fullLabel}: ${day.count} karya`}
                      title={`${day.fullLabel}: ${day.count} karya`}
                    >
                      <span className="adm-chart-count">{day.count}</span>
                      <div className="adm-chart-track">
                        {day.count > 0 ? (
                          <span
                            className="adm-chart-bar"
                            style={{
                              height: `${heightPercent}%`,
                              '--bar-delay': `${index * 55}ms`,
                            }}
                          />
                        ) : (
                          <span
                            className="adm-chart-bar is-zero"
                            style={{ '--bar-delay': `${index * 55}ms` }}
                          />
                        )}
                      </div>
                      <span className="adm-chart-day">{day.weekday}</span>
                      <span className="adm-chart-date">
                        {day.dayNumber} {day.monthShort}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="adm-chart-foot">
                <span>
                  Total 7 hari: <strong>{chart.total} karya</strong>
                </span>
                <span>
                  Rata-rata: <strong>{formatDecimal(chart.average)} karya/hari</strong>
                </span>
                <span>
                  Puncak: <strong>{chart.max} karya</strong>
                </span>
              </div>
            </section>

            <section className="adm-card adm-card-pad" aria-labelledby="adm-inst-title">
              <div className="adm-card-head">
                <div>
                  <h2 id="adm-inst-title" className="adm-card-title">
                    Institusi Terbanyak
                  </h2>
                  <p className="adm-card-sub">
                    Lima asal sekolah/instansi dengan karya terbanyak.
                  </p>
                </div>
                <span className="adm-card-badge">{ranking.totalInstitutions} institusi</span>
              </div>

              {ranking.items.length === 0 ? (
                <div className="adm-mini-empty">
                  <span className="adm-mini-empty-icon" aria-hidden="true">
                    <Building2 size={20} strokeWidth={2} />
                  </span>
                  <p>Belum ada data institusi yang bisa ditampilkan.</p>
                </div>
              ) : (
                <ol className="adm-inst-list">
                  {ranking.items.map((item, index) => {
                    const relativeWidth = Math.max(
                      8,
                      Math.round((item.count / ranking.items[0].count) * 100),
                    );
                    return (
                      <li key={item.name} className="adm-inst-item">
                        <div className="adm-inst-head">
                          <span className="adm-inst-name" title={item.name}>
                            <span className="adm-inst-rank" aria-hidden="true">
                              {index + 1}
                            </span>
                            <span className="adm-inst-text">{item.name}</span>
                          </span>
                          <span className="adm-inst-count">
                            {item.count} karya · {item.share}%
                          </span>
                        </div>
                        <div className="adm-inst-bar" aria-hidden="true">
                          <span style={{ width: `${relativeWidth}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {ranking.othersCount > 0 && (
                <p className="adm-card-footnote">
                  + {ranking.othersCount} institusi lainnya dengan karya yang tampil.
                </p>
              )}
            </section>
          </div>

          {/* Karya terbaru */}
          <section className="adm-card adm-recent" aria-labelledby="adm-recent-title">
            <div className="adm-card-head adm-recent-head">
              <div>
                <h2 id="adm-recent-title" className="adm-card-title">
                  Karya Terbaru
                </h2>
                <p className="adm-card-sub">Lima karya yang paling baru masuk ke galeri publik.</p>
              </div>
              <button
                type="button"
                className="adm-btn adm-btn-secondary adm-btn-sm"
                onClick={() => onNavigate('karya')}
              >
                <span>Lihat semua</span>
                <ArrowRight size={14} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </div>

            {recent.length === 0 ? (
              <div className="adm-mini-empty">
                <span className="adm-mini-empty-icon" aria-hidden="true">
                  <FileVideo2 size={20} strokeWidth={2} />
                </span>
                <p>Belum ada karya yang tampil di galeri. Tambahkan karya pertama untuk memulai.</p>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={onAdd}>
                  <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                  <span>Tambah Karya</span>
                </button>
              </div>
            ) : (
              <ul className="adm-recent-list">
                {recent.map((item) => {
                  const [lead, ...others] = item.members;
                  return (
                    <li key={item.id} className="adm-recent-row">
                      <button
                        type="button"
                        className="adm-work-thumb adm-recent-thumb"
                        onClick={() => openVideo(item)}
                        aria-label={`Putar video karya ${item.members.join(', ')}`}
                      >
                        <YouTubeThumbnail
                          key={item.youtubeId}
                          videoId={item.youtubeId}
                          alt=""
                          className="adm-thumb-img"
                        />
                        <span className="adm-thumb-play" aria-hidden="true">
                          <Play size={12} fill="currentColor" strokeWidth={0} />
                        </span>
                      </button>

                      <div className="adm-recent-info">
                        <div className="adm-work-name">
                          <span className="adm-work-lead" title={lead}>
                            {lead}
                          </span>
                          <span className="adm-badge is-participant">Peserta</span>
                        </div>
                        <p className="adm-recent-meta">
                          <span className="adm-meta-item">
                            <Building2 size={12} strokeWidth={2.2} aria-hidden="true" />
                            <span className="adm-meta-truncate">{item.institution}</span>
                          </span>
                          <span className="adm-meta-item">
                            <CalendarDays size={12} strokeWidth={2.2} aria-hidden="true" />
                            {formatDateId(item.createdAt)}
                          </span>
                          {others.length > 0 && (
                            <span className="adm-meta-item">{item.members.length} nama</span>
                          )}
                        </p>
                      </div>

                      <div className="adm-recent-actions">
                        {item.githubUrl && (
                          <a
                            href={item.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="adm-icon-btn"
                            title="Buka repository GitHub"
                            aria-label={`Buka repository GitHub karya ${lead} (tab baru)`}
                          >
                            <GitBranch size={14} strokeWidth={2.2} aria-hidden="true" />
                          </a>
                        )}
                        {item.deploymentUrl && (
                          <a
                            href={item.deploymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="adm-icon-btn"
                            title="Buka demo live"
                            aria-label={`Buka demo live karya ${lead} (tab baru)`}
                          >
                            <Globe size={14} strokeWidth={2.2} aria-hidden="true" />
                          </a>
                        )}
                        <button
                          type="button"
                          className="adm-icon-btn"
                          onClick={() => openVideo(item)}
                          title="Putar video"
                          aria-label={`Putar video karya ${lead}`}
                        >
                          <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {activeVideo && <VideoModal submission={activeVideo} onClose={closeVideo} />}
    </div>
  );
}
