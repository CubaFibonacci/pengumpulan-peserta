import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Database,
  FileJson,
  FileSpreadsheet,
  Settings,
  ShieldAlert,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { ConfirmDialog } from './ConfirmDialog';
import { getWibDateStamp, submissionsToCsv } from '../utils/csv';
import { downloadTextFile } from '../utils/download';
import {
  calculateFinalScore,
  calculateScoreSummary,
  calculateSession1Score,
  calculateWeightedScore,
  normalizeScoreRecord,
  SESSION1_CRITERIA,
  SESSION1_MAX_WEIGHT,
  SESSION2_CRITERIA,
  SESSION2_MAX_WEIGHT,
} from '../utils/scoring';
import { CLEAR_PARTICIPANTS_CONFIRMATION } from '../services/submissionService';

/**
 * Halaman pengaturan: informasi acara, ekspor data (JSON & CSV), keamanan sesi,
 * dan zona berbahaya untuk menghapus seluruh karya di server.
 */
export function AdminSettings({
  submissions,
  scoresById,
  user = null,
  onClearParticipants,
  onNotify,
}) {
  const [confirmAction, setConfirmAction] = useState(null);

  const scoreEntries = useMemo(() => {
    const submissionIds = new Set(submissions.map((item) => item.id));
    const records =
      scoresById instanceof Map
        ? Array.from(scoresById.values())
        : Object.values(scoresById ?? {});
    const seen = new Set();
    const entries = [];

    for (const rawRecord of records) {
      const record = normalizeScoreRecord(rawRecord);
      if (!record || !submissionIds.has(record.submissionId) || seen.has(record.submissionId)) {
        continue;
      }
      seen.add(record.submissionId);

      const session1Summary = record.session1
        ? calculateWeightedScore(record.session1.scores, SESSION1_CRITERIA)
        : null;
      const session2Summary = record.session2
        ? calculateWeightedScore(record.session2.scores, SESSION2_CRITERIA)
        : null;
      const session1Score = record.session1
        ? calculateSession1Score(record.session1.scores)
        : null;
      const finalScore = record.session2 ? calculateFinalScore(record.session2.scores) : null;
      const legacySummary = record.session2
        ? calculateScoreSummary(record.session2.scores)
        : null;

      entries.push({
        submissionId: record.submissionId,
        session1: record.session1
          ? {
              scores: record.session1.scores,
              note: record.session1.note,
              updatedAt: record.session1.updatedAt,
              weighted: session1Summary?.weighted ?? null,
              maxWeight: session1Summary?.maxWeight ?? SESSION1_MAX_WEIGHT,
              total: session1Summary?.weighted ?? null,
              score: session1Score,
            }
          : null,
        session2: record.session2
          ? {
              scores: record.session2.scores,
              note: record.session2.note,
              updatedAt: record.session2.updatedAt,
              weighted: session2Summary?.weighted ?? null,
              maxWeight: session2Summary?.maxWeight ?? SESSION2_MAX_WEIGHT,
              total: session2Summary?.weighted ?? null,
              score: finalScore,
            }
          : null,
        // Field kompatibel format lama, diambil dari Sesi 2 (final).
        scores: record.session2?.scores ?? null,
        note: record.session2?.note ?? '',
        total: legacySummary?.total ?? null,
        average: legacySummary?.average ?? null,
        session1Score,
        finalScore,
        updatedAt: record.updatedAt,
      });
    }

    return entries.sort((a, b) => a.submissionId.localeCompare(b.submissionId));
  }, [submissions, scoresById]);

  const totalRecords = submissions.length;
  const canClearParticipants = totalRecords > 0;

  const handleExportJson = () => {
    const scoredIds = new Set(scoreEntries.map((entry) => entry.submissionId));
    const scoredWorks = submissions.filter((item) => scoredIds.has(item.id)).length;

    const payload = {
      meta: {
        app: APP_CONFIG.eventName,
        eventName: APP_CONFIG.eventName,
        organizer: APP_CONFIG.organizer,
        exportedAt: new Date().toISOString(),
        storage: 'server',
        totalRecords,
        totalScores: scoreEntries.length,
        scoredWorks,
      },
      submissions: submissions.map((item) => ({
        id: item.id,
        members: item.members,
        institution: item.institution,
        youtubeId: item.youtubeId,
        youtubeUrl: item.youtubeUrl,
        githubUrl: item.githubUrl ?? null,
        deploymentUrl: item.deploymentUrl ?? null,
        isDisqualified: item.isDisqualified === true,
        disqualifiedReason: item.isDisqualified ? item.disqualifiedReason ?? null : null,
        disqualifiedAt: item.isDisqualified ? item.disqualifiedAt ?? null : null,
        createdAt: item.createdAt,
      })),
      scores: scoreEntries,
    };

    const filename = `padeco-2026-data-${getWibDateStamp()}.json`;
    downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    onNotify({
      title: 'Data JSON berhasil diunduh',
      message: `${totalRecords} karya dan ${scoreEntries.length} penilaian diekspor ke berkas ${filename}.`,
    });
  };

  const handleExportCsv = () => {
    const filename = `padeco-2026-karya-${getWibDateStamp()}.csv`;
    downloadTextFile(filename, submissionsToCsv(submissions), 'text/csv;charset=utf-8');
    onNotify({
      title: 'CSV berhasil diunduh',
      message: `${totalRecords} karya di galeri publik diekspor ke berkas ${filename}.`,
    });
  };

  let confirmDialog = null;

  if (confirmAction === 'clear-participants') {
    confirmDialog = {
      variant: 'danger',
      title: 'Hapus semua karya?',
      description: (
        <>
          Seluruh <strong>{totalRecords} karya</strong> yang tersimpan di server beserta
          penilaian Sesi 1 dan Sesi 2 akan dihapus permanen dari galeri publik.
        </>
      ),
      detail:
        'Tindakan ini tidak dapat dibatalkan. Pastikan Anda sudah memiliki cadangan (backup) database SQLite / volume Railway (mis. /data/padeco.db) sebelum melanjutkan.',
      confirmLabel: 'Hapus Semua Karya',
      busyLabel: 'Menghapus...',
      confirmText: CLEAR_PARTICIPANTS_CONFIRMATION,
      icon: <Trash2 size={22} strokeWidth={2.1} />,
      onConfirm: async () => {
        await onClearParticipants();
      },
    };
  }

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <p className="adm-eyebrow">
            <Settings size={13} strokeWidth={2.4} aria-hidden="true" />
            Pengaturan
          </p>
          <h1 className="adm-page-title">Pengaturan dashboard</h1>
          <p className="adm-page-sub">
            Lihat informasi acara, ekspor data karya, dan kelola data yang tersimpan di server.
          </p>
        </div>
      </div>

      <div className="adm-callout" role="note">
        <span className="adm-callout-icon" aria-hidden="true">
          <Database size={18} strokeWidth={2.1} />
        </span>
        <p>
          <strong>Penyimpanan server.</strong> Dashboard ini membaca dan menulis data yang sama
          dengan galeri publik melalui API terautentikasi (<code className="adm-code">/api/admin</code>{' '}
          dan <code className="adm-code">/api/penilaian</code>). Karya dan penilaian juri tersimpan
          di database server, sehingga perubahan langsung terlihat di galeri publik untuk semua
          pengunjung dan tidak terikat pada browser tertentu.
        </p>
      </div>

      <div className="adm-settings-grid">
        <div className="adm-stack">
          {/* Informasi acara */}
          <section className="adm-card adm-card-pad" aria-labelledby="adm-set-event">
            <div className="adm-card-head">
              <div className="adm-card-title-row">
                <span className="adm-section-icon" aria-hidden="true">
                  <CalendarDays size={18} strokeWidth={2.1} />
                </span>
                <div>
                  <h2 id="adm-set-event" className="adm-card-title">
                    Informasi Acara
                  </h2>
                  <p className="adm-card-sub">Identitas PADECO 2026 dari konfigurasi aplikasi.</p>
                </div>
              </div>
            </div>

            <dl className="adm-info-list">
              <div className="adm-info-row">
                <dt className="adm-info-label">Nama Acara</dt>
                <dd className="adm-info-value">{APP_CONFIG.eventName}</dd>
              </div>
              <div className="adm-info-row">
                <dt className="adm-info-label">Penyelenggara</dt>
                <dd className="adm-info-value">{APP_CONFIG.organizer}</dd>
              </div>
              <div className="adm-info-row">
                <dt className="adm-info-label">Tema</dt>
                <dd className="adm-info-value">“{APP_CONFIG.theme}”</dd>
              </div>
              <div className="adm-info-row">
                <dt className="adm-info-label">Batas Pengumpulan</dt>
                <dd className="adm-info-value">
                  {APP_CONFIG.deadlineLabel}
                  <span className="adm-info-note">{APP_CONFIG.deadlineIso}</span>
                </dd>
              </div>
            </dl>

            <p className="adm-card-footnote">
              Ubah nilai ini di <code className="adm-code">src/config/app.js</code>.
            </p>
          </section>

          {/* Ekspor data */}
          <section className="adm-card adm-card-pad" aria-labelledby="adm-set-export">
            <div className="adm-card-head">
              <div className="adm-card-title-row">
                <span className="adm-section-icon" aria-hidden="true">
                  <FileJson size={18} strokeWidth={2.1} />
                </span>
                <div>
                  <h2 id="adm-set-export" className="adm-card-title">
                    Ekspor Data
                  </h2>
                  <p className="adm-card-sub">
                    Unduh salinan data untuk arsip, laporan, atau migrasi.
                  </p>
                </div>
              </div>
            </div>

            <div className="adm-action-list">
              <div className="adm-action-row">
                <div className="adm-action-text">
                  <p className="adm-action-title">Ekspor JSON lengkap</p>
                  <p className="adm-action-desc">
                    Seluruh {totalRecords} karya di galeri publik beserta {scoreEntries.length}{' '}
                    data penilaian juri, metadata ekspor, dan tautan karyanya.
                  </p>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary adm-btn-sm"
                  onClick={handleExportJson}
                >
                  <FileJson size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Unduh JSON</span>
                </button>
              </div>

              <div className="adm-action-row">
                <div className="adm-action-text">
                  <p className="adm-action-title">Ekspor CSV karya</p>
                  <p className="adm-action-desc">
                    {totalRecords} karya di galeri publik dalam format tabel (comma-separated
                    values), lengkap dengan tautan repository GitHub dan demo live.
                  </p>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary adm-btn-sm"
                  onClick={handleExportCsv}
                  disabled={totalRecords === 0}
                >
                  <FileSpreadsheet size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Unduh CSV</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="adm-stack">
          {/* Keamanan */}
          <section className="adm-card adm-card-pad" aria-labelledby="adm-set-security">
            <div className="adm-card-head">
              <div className="adm-card-title-row">
                <span className="adm-section-icon" aria-hidden="true">
                  <ShieldAlert size={18} strokeWidth={2.1} />
                </span>
                <div>
                  <h2 id="adm-set-security" className="adm-card-title">
                    Keamanan &amp; Akses
                  </h2>
                  <p className="adm-card-sub">Sesi admin dan perlindungan endpoint server.</p>
                </div>
              </div>
            </div>

            <dl className="adm-info-list">
              <div className="adm-info-row">
                <dt className="adm-info-label">Akun Aktif</dt>
                <dd className="adm-info-value">{user?.username || '—'}</dd>
              </div>
              <div className="adm-info-row">
                <dt className="adm-info-label">Email</dt>
                <dd className="adm-info-value">{user?.email || '—'}</dd>
              </div>
              <div className="adm-info-row">
                <dt className="adm-info-label">Peran</dt>
                <dd className="adm-info-value">
                  {user?.role || 'admin'}
                  <span className="adm-info-note">Diverifikasi server di setiap permintaan</span>
                </dd>
              </div>
            </dl>

            <p className="adm-prose">
              Login diverifikasi sepenuhnya oleh backend Express. Password admin disimpan sebagai
              hash bcrypt di tabel <code className="adm-code">users</code> (dibuat lewat{' '}
              <code className="adm-code">npm run seed</code> dari variabel{' '}
              <code className="adm-code">ADMIN_USERNAME</code>,{' '}
              <code className="adm-code">ADMIN_EMAIL</code>, dan{' '}
              <code className="adm-code">ADMIN_PASSWORD</code> di file{' '}
              <code className="adm-code">.env</code> server). Setelah login, server memasang JWT di
              cookie <code className="adm-code">HttpOnly</code> (SameSite, Secure di produksi)
              sehingga token tidak pernah bisa dibaca JavaScript dan tidak disimpan di localStorage
              atau sessionStorage.
            </p>
            <p className="adm-prose">
              Endpoint admin dan penilaian dilindungi <code className="adm-code">requireAuth</code>{' '}
              + <code className="adm-code">requireAdmin</code>, percobaan login dibatasi 5 kali gagal
              per 15 menit per IP, dan sesi yang tidak valid (401/403) otomatis menutup dashboard
              serta mengembalikan Anda ke halaman login. Rahasia JWT diatur lewat{' '}
              <code className="adm-code">JWT_SECRET</code> di <code className="adm-code">.env</code>{' '}
              server — jangan dibagikan atau di-commit.
            </p>
          </section>

          {/* Zona berbahaya */}
          <section className="adm-card adm-card-pad adm-danger" aria-labelledby="adm-set-danger">
            <div className="adm-card-head">
              <div className="adm-card-title-row">
                <span className="adm-section-icon is-danger" aria-hidden="true">
                  <TriangleAlert size={18} strokeWidth={2.1} />
                </span>
                <div>
                  <h2 id="adm-set-danger" className="adm-card-title">
                    Zona Berbahaya
                  </h2>
                  <p className="adm-card-sub">
                    Tindakan di bawah ini mengubah data server secara permanen.
                  </p>
                </div>
              </div>
            </div>

            <div className="adm-action-list">
              <div className="adm-action-row">
                <div className="adm-action-text">
                  <p className="adm-action-title">Hapus semua karya</p>
                  <p className="adm-action-desc">
                    Menghapus {totalRecords} karya beserta penilaian Sesi 1 dan Sesi 2 dari
                    database server. Tindakan ini tidak dapat dibatalkan — backup database SQLite
                    / volume Railway (mis. <code className="adm-code">/data/padeco.db</code>) lebih
                    dulu.
                  </p>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn-danger-outline adm-btn-sm"
                  onClick={() => setConfirmAction('clear-participants')}
                  disabled={!canClearParticipants}
                >
                  <Trash2 size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Hapus Semua Karya</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {confirmDialog && (
        <ConfirmDialog
          {...confirmDialog}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}
