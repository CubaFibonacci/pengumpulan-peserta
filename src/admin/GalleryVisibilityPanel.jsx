import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * Panel status galeri publik di bagian atas Dashboard Admin.
 * Admin dapat menampilkan / menyembunyikan seluruh karya peserta dari publik.
 * Publikasi selalu melewati dialog konfirmasi agar tidak terklik tidak sengaja.
 */
export function GalleryVisibilityPanel({
  galleryPublished,
  isLoading = false,
  workCount = 0,
  onChange,
}) {
  const [confirmAction, setConfirmAction] = useState(null);

  const confirmDialog =
    confirmAction === 'show'
      ? {
          variant: 'primary',
          title: 'Tampilkan galeri ke publik?',
          description: (
            <>
              Seluruh <strong>{workCount} karya</strong> peserta beserta nama anggota, video
              YouTube, tautan GitHub, dan link deployment akan langsung dapat dilihat siapa saja
              di halaman publik.
            </>
          ),
          detail: 'Pastikan proses penilaian sudah selesai sebelum mempublikasikan galeri.',
          confirmLabel: 'Ya, Tampilkan Galeri',
          busyLabel: 'Menampilkan...',
          icon: <Eye size={22} strokeWidth={2.1} />,
          onConfirm: async () => {
            await onChange(true);
          },
        }
      : confirmAction === 'hide'
        ? {
            variant: 'danger',
            title: 'Sembunyikan galeri dari publik?',
            description: (
              <>
                Seluruh <strong>{workCount} karya</strong> peserta akan disembunyikan sementara
                dari halaman publik. Data tetap aman dan tetap terlihat di dashboard admin.
              </>
            ),
            detail: 'Galeri dapat ditampilkan kembali kapan saja dari dashboard ini.',
            confirmLabel: 'Ya, Sembunyikan',
            busyLabel: 'Menyembunyikan...',
            icon: <EyeOff size={22} strokeWidth={2.1} />,
            onConfirm: async () => {
              await onChange(false);
            },
          }
        : null;

  return (
    <>
      <section
        className={`adm-gallery-panel ${galleryPublished ? 'is-published' : 'is-hidden'}`}
        aria-labelledby="adm-gallery-panel-title"
      >
        <div className="adm-gallery-panel-main">
          <span className="adm-gallery-panel-icon" aria-hidden="true">
            {galleryPublished ? (
              <Eye size={21} strokeWidth={2.1} />
            ) : (
              <EyeOff size={21} strokeWidth={2.1} />
            )}
          </span>
          <div className="adm-gallery-panel-text">
            <p className="adm-gallery-panel-eyebrow">Visibilitas Galeri Publik</p>
            <h2 id="adm-gallery-panel-title" className="adm-gallery-panel-title">
              {galleryPublished
                ? 'Galeri karya ditampilkan ke publik'
                : 'Galeri karya disembunyikan dari publik'}
            </h2>
            <p className="adm-gallery-panel-status">
              Status Galeri Publik:{' '}
              <span
                className={`adm-gallery-badge ${galleryPublished ? 'is-published' : 'is-hidden'}`}
              >
                {isLoading
                  ? 'Memuat status...'
                  : galleryPublished
                    ? 'Ditampilkan'
                    : 'Disembunyikan (Tahap Penilaian)'}
              </span>
            </p>
            <p className="adm-gallery-panel-desc">
              {galleryPublished
                ? `${workCount} karya peserta saat ini dapat dilihat publik beserta video, repository GitHub, dan demo live-nya.`
                : 'Karya peserta tetap tersimpan dan dapat dinilai lewat dashboard admin. Hasil karya tidak dikirim ke publik sampai galeri ditampilkan.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`adm-btn adm-gallery-toggle-btn ${
            galleryPublished ? 'adm-btn-secondary' : 'adm-btn-primary'
          }`}
          onClick={() => setConfirmAction(galleryPublished ? 'hide' : 'show')}
          disabled={isLoading}
        >
          {galleryPublished ? (
            <EyeOff size={15} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Eye size={15} strokeWidth={2.4} aria-hidden="true" />
          )}
          <span>
            {galleryPublished
              ? 'Sembunyikan Galeri dari Publik'
              : 'Tampilkan Galeri ke Publik'}
          </span>
        </button>
      </section>

      {confirmDialog && (
        <ConfirmDialog
          {...confirmDialog}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </>
  );
}
