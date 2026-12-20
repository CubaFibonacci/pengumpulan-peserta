import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Database,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  RotateCcw,
  Settings,
  ShieldAlert,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { ConfirmDialog } from './ConfirmDialog';
import { getWibDateStamp, submissionsToCsv } from '../utils/csv';
import { downloadTextFile } from '../utils/download';
import { padTwo } from '../utils/format';
import { calculateScoreSummary } from '../utils/scoring';
import { getSourceCounts } from './submissionFilters';

/**
 * Halaman pengaturan: informasi acara, ekspor data, pengelolaan karya contoh,
 * keamanan sesi, dan zona berbahaya untuk menghapus/mereset data di server.
 */
export function AdminSettings({
  submissions,
  scoresById,
  hasScoreOverrides = false,
  user = null,
  onRestoreAllDemos,
  onClearParticipants,
  onResetAll,
  onNotify,
}) {
  const [confirmAction, setConfirmAction] = useState(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const counts = useMemo(() => getSourceCounts(submissions), [submissions]);
  const scoreEntries = useMemo(() => {
    const submissionIds = new Set(submissions.map((item) => item.id));
    return Object.values(scoresById ?? {})
      .filter((record) => record && submissionIds.has(record.submissionId))
      .map((record) => {
        const summary = calculateScoreSummary(record.scores);
        return {
          submissionId: record.submissionId,
          scores: record.scores,
          total: summary?.total ?? null,
          average: summary?.average ?? null,
          note: record.note ?? '',
          updatedAt: record.updatedAt,
        };
      })
      .sort((a, b) => a.submissionId.localeCompare(b.submissionId));
  }, [submissions, scoresById]);

  const totalRecords = submissions.length;
  const canRestoreDemos = counts.hidden > 0;
  const totalDemos = counts.demo + counts.hidden;
  const canClearParticipants = counts.participants > 0;
  const canResetAll = counts.participants > 0 || counts.hidden > 0 || hasScoreOverrides;

  const handleExportJson = () => {
    const scoredIds = new Set(scoreEntries.map((entry) => entry.submissionId));
    const scoredVisibleWorks = submissions.filter(
      (item) => !item.isHidden && scoredIds.has(item.id),
    ).length;

    const payload = {
      meta: {
        app: APP_CONFIG.eventName,
        eventName: APP_CONFIG.eventName,
        organizer: APP_CONFIG.organizer,
        exportedAt: new Date().toISOString(),
        storage: 'server',
        totalRecords,
        visibleWorks: counts.all,
        hiddenDemos: counts.hidden,
        totalScores: scoreEntries.length,
        scoredVisibleWorks,
      },
      submissions: submissions.map((item) => ({
        id: item.id,
        members: item.members,
        institution: item.institution,
        youtubeId: item.youtubeId,
        youtubeUrl: item.youtubeUrl,
        createdAt: item.createdAt,
        isDemo: Boolean(item.isDemo),
        isHidden: Boolean(item.isHidden),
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
    const visible = submissions.filter((item) => !item.isHidden);
    const filename = `padeco-2026-karya-tampil-${getWibDateStamp()}.csv`;
    downloadTextFile(filename, submissionsToCsv(visible), 'text/csv;charset=utf-8');
    onNotify({
      title: 'CSV berhasil diunduh',
      message: `${visible.length} karya yang tampil diekspor ke berkas ${filename}.`,
    });
  };

  const handleRestoreAllDemos = async () => {
    if (isRestoring) return;
    setIsRestoring(true);
    try {
      await onRestoreAllDemos();
    } catch {
      // Pesan kesalahan sudah ditampilkan sebagai toast oleh AdminApp.
    } finally {
      setIsRestoring(false);
    }
  };

  let confirmDialog = null;

  if (confirmAction === 'clear-participants') {
    confirmDialog = {
      variant: 'danger',
      title: 'Hapus semua karya peserta?',
      description: (
        <>
          Seluruh <strong>{counts.participants} karya peserta</strong> yang tersimpan di server
          beserta penilaiannya akan dihapus permanen dari galeri publik.
        </>
      ),
      detail:
        'Karya contoh, status sembunyinya, dan penilaian karya contoh tidak terpengaruh. Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Hapus Semua Karya Peserta',
      busyLabel: 'Menghapus...',
      icon: <Trash2 size={22} strokeWidth={2.1} />,
      onConfirm: async () => {
        await onClearParticipants();
      },
    };
  } else if (confirmAction === 'reset-all') {
    const detailParts = [`${counts.participants} karya peserta akan dihapus`];
    if (counts.hidden > 0) {
      detailParts.push(`${counts.hidden} karya contoh yang disembunyikan akan ditampilkan kembali`);
    }
    if (hasScoreOverrides) {
      detailParts.push('seluruh perubahan penilaian juri akan direset');
    }
    const resetDetail = `${detailParts.join(' · ')}. Tindakan ini tidak dapat dibatalkan.`;

    confirmDialog = {
      variant: 'danger',
      title: 'Reset seluruh data server?',
      description: (
        <>
          Data di server akan dikembalikan ke kondisi awal: semua karya peserta dihapus dan
          seluruh karya contoh ditampilkan kembali di galeri publik dengan penilaian bawaannya.
        </>
      ),
      detail: resetDetail,
      confirmLabel: 'Reset Data Server',
      busyLabel: 'Mereset...',
      icon: <TriangleAlert size={22} strokeWidth={2.1} />,
      onConfirm: async () => {
        await onResetAll();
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
          pengunjung dan tidak lagi terikat pada browser tertentu.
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
                    Seluruh {totalRecords} karya (termasuk contoh tersembunyi) beserta{' '}
                    {scoreEntries.length} data penilaian juri, metadata ekspor, dan status
                    tampilnya.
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
                  <p className="adm-action-title">Ekspor CSV karya tampil</p>
                  <p className="adm-action-desc">
                    {counts.all} karya yang sedang tampil di galeri publik dalam format tabel
                    (comma-separated values).
                  </p>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary adm-btn-sm"
                  onClick={handleExportCsv}
                  disabled={counts.all === 0}
                >
                  <FileSpreadsheet size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Unduh CSV</span>
                </button>
              </div>
            </div>
          </section>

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
              <code className="adm-code">ADMIN_PASSWORD</code> di file <code className="adm-code">.env</code>{' '}
              server). Setelah login, server memasang JWT di cookie{' '}
              <code className="adm-code">HttpOnly</code> (SameSite, Secure di produksi) sehingga
              token tidak pernah bisa dibaca JavaScript dan tidak disimpan di localStorage atau
              sessionStorage.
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
        </div>

        <div className="adm-stack">
          {/* Data contoh */}
          <section className="adm-card adm-card-pad" aria-labelledby="adm-set-demo">
            <div className="adm-card-head">
              <div className="adm-card-title-row">
                <span className="adm-section-icon" aria-hidden="true">
                  <Eye size={18} strokeWidth={2.1} />
                </span>
                <div>
                  <h2 id="adm-set-demo" className="adm-card-title">
                    Data Contoh (Demo)
                  </h2>
                  <p className="adm-card-sub">Atur tampilan karya dummy di galeri publik.</p>
                </div>
              </div>
            </div>

            <div className="adm-mini-stats">
              <div className="adm-mini-stat">
                <span className="adm-mini-stat-icon is-active" aria-hidden="true">
                  <Eye size={16} strokeWidth={2.2} />
                </span>
                <div>
                  <p className="adm-mini-stat-value">{padTwo(counts.demo)}</p>
                  <p className="adm-mini-stat-label">Contoh aktif</p>
                </div>
              </div>
              <div className="adm-mini-stat">
                <span className="adm-mini-stat-icon is-hidden" aria-hidden="true">
                  <EyeOff size={16} strokeWidth={2.2} />
                </span>
                <div>
                  <p className="adm-mini-stat-value">{padTwo(counts.hidden)}</p>
                  <p className="adm-mini-stat-label">Disembunyikan</p>
                </div>
              </div>
            </div>

            <p className="adm-prose">
              {totalDemos > 0
                ? 'Karya contoh disimpan di database server agar galeri langsung hidup. Menyembunyikan karya contoh tidak menghapusnya permanen — Anda bisa menampilkannya kembali kapan saja.'
                : 'Belum ada karya contoh di database. Jalankan ulang seed dengan SEED_DEMO_DATA=true di .env server untuk menambahkan data contoh awal.'}
            </p>

            <div className="adm-card-actions">
              <button
                type="button"
                className="adm-btn adm-btn-secondary"
                onClick={handleRestoreAllDemos}
                disabled={!canRestoreDemos || isRestoring}
              >
                {isRestoring ? (
                  <>
                    <span className="adm-spinner" aria-hidden="true" />
                    <span>Memulihkan...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw size={15} strokeWidth={2.3} aria-hidden="true" />
                    <span>Tampilkan Semua Karya Contoh</span>
                  </>
                )}
              </button>
              {!canRestoreDemos && (
                <p className="adm-inline-note">
                  {totalDemos > 0
                    ? 'Semua karya contoh sudah tampil.'
                    : 'Tidak ada karya contoh di database.'}
                </p>
              )}
            </div>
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
                  <p className="adm-action-title">Hapus semua karya peserta</p>
                  <p className="adm-action-desc">
                    Menghapus {counts.participants} kiriman peserta beserta penilaiannya dari
                    database server. Karya contoh dan status sembunyinya tidak terpengaruh.
                  </p>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn-danger-outline adm-btn-sm"
                  onClick={() => setConfirmAction('clear-participants')}
                  disabled={!canClearParticipants}
                >
                  <Trash2 size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>Hapus Karya Peserta</span>
                </button>
              </div>

              <div className="adm-action-row">
                <div className="adm-action-text">
                  <p className="adm-action-title">Reset seluruh data server</p>
                  <p className="adm-action-desc">
                    Mengembalikan kondisi awal: karya peserta dan penilaiannya dihapus, penilaian
                    karya contoh direset ke nilai bawaan, serta semua karya contoh ditampilkan
                    kembali di galeri publik.
                  </p>
                </div>
                <button
                  type="button"
                  className="adm-btn adm-btn-danger adm-btn-sm"
                  onClick={() => setConfirmAction('reset-all')}
                  disabled={!canResetAll}
                >
                  <RotateCcw size={14} strokeWidth={2.3} aria-hidden="true" />
                  <span>Reset Data Server</span>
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
