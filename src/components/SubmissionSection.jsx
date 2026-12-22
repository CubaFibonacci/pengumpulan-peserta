import { CalendarDays, Info, Lock, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { InlineDeadlineStatus } from './Countdown';
import { SubmissionForm } from './SubmissionForm';

function getSteps(galleryPublished) {
  return [
    {
      title: 'Siapkan video di YouTube',
      description:
        'Unggah karyamu ke YouTube, lalu atur visibilitas ke Publik atau Unlisted agar bisa dibuka juri dan peserta lain.',
    },
    {
      title: 'Isi data singkat',
      description:
        'Tulis nama tim dan/atau anggota, asal sekolah atau instansi, lalu tempel tautan video YouTube, link repositori GitHub, dan link deployment/demo live karyamu.',
    },
    {
      title: galleryPublished ? 'Kirim dan tampil di galeri' : 'Kirim untuk dinilai panitia',
      description: galleryPublished
        ? 'Tekan Kirim Karya. Karyamu langsung masuk ke galeri publik dan bisa ditonton oleh semua peserta.'
        : 'Tekan Kirim Karya. Karyamu diterima panitia dan akan ditampilkan di galeri publik setelah proses penilaian selesai.',
    },
  ];
}

/**
 * Pemberitahuan setelah batas waktu pengumpulan terlewat: formulir diganti dengan
 * kartu rapi bertuliskan "Pengumpulan Karya Telah Ditutup" + waktu penutupan.
 */
function SubmissionClosedNotice({ deadlineLabel, galleryPublished = false }) {
  return (
    <div className="form-card submission-closed" role="status">
      <span className="submission-closed-badge" aria-hidden="true">
        <Lock size={22} strokeWidth={2.2} />
      </span>
      <h3 className="submission-closed-title">Pengumpulan Karya Telah Ditutup</h3>
      <p className="submission-closed-text">
        Masa pengumpulan karya PADECO 2026 telah berakhir pada{' '}
        <strong>{deadlineLabel}</strong>. Terima kasih kepada seluruh peserta yang telah
        mengirimkan karya terbaiknya.
      </p>
      <div className="submission-closed-meta">
        <CalendarDays size={15} strokeWidth={2.2} aria-hidden="true" />
        <span>Ditutup pada {deadlineLabel}</span>
      </div>
      <p className="submission-closed-note">
        {galleryPublished
          ? 'Karya yang sudah dikirim tetap dapat dilihat di galeri publik di bawah halaman ini.'
          : 'Galeri karya akan ditampilkan ke publik setelah proses penilaian selesai.'}
      </p>
    </div>
  );
}

/**
 * Bagian formulir pengumpulan: kartu formulir + panel panduan berwarna navy.
 * Setelah batas waktu (`isClosed`), formulir disembunyikan dan diganti
 * pemberitahuan "Pengumpulan Karya Telah Ditutup".
 */
export function SubmissionSection({
  onCreate,
  isClosed = false,
  deadlineIso = APP_CONFIG.deadlineIso,
  deadlineLabel = APP_CONFIG.deadlineLabel,
  galleryPublished = false,
}) {
  const steps = getSteps(galleryPublished);

  return (
    <section id="kumpulkan" className="submission-section" aria-labelledby="submission-title">
      <div className="dot-field submission-dots" aria-hidden="true" />

      <div className="container-wide relative">
        <div className="section-head" data-reveal>
          <div className="max-w-[660px]">
            <p className="eyebrow">
              <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
              Formulir Pengumpulan
            </p>
            <h2 id="submission-title" className="section-title">
              Kumpulkan karya terbaikmu.
            </h2>
          </div>
          <p className="section-lead max-w-[430px]">
            {galleryPublished
              ? 'Satu formulir, lima isian. Setelah dikirim, karyamu langsung tampil di galeri publik dan bisa ditonton semua peserta.'
              : 'Satu formulir, lima isian. Karya yang dikirim akan diterima panitia dan dipublikasikan setelah tahap penilaian selesai.'}
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-8">
          <div className="min-w-0" data-reveal>
            {isClosed ? (
              <SubmissionClosedNotice
                deadlineLabel={deadlineLabel}
                galleryPublished={galleryPublished}
              />
            ) : (
              <>
                <div className="submission-deadline-banner" role="note">
                  <CalendarDays size={16} strokeWidth={2.3} aria-hidden="true" />
                  <span>
                    Batas pengumpulan: <strong>{deadlineLabel}</strong>
                  </span>
                </div>
                <SubmissionForm onSubmit={onCreate} galleryPublished={galleryPublished} />
              </>
            )}
          </div>

          <aside
            className="submission-aside"
            data-reveal
            style={{ '--reveal-delay': '120ms' }}
            aria-label="Panduan pengumpulan karya"
          >
            <span className="aside-orbit" aria-hidden="true" />
            <span className="aside-glow" aria-hidden="true" />

            <div className="relative z-10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="aside-kicker">
                    <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
                    Panduan singkat
                  </p>
                  <h3 className="aside-title">Tiga langkah, karyamu siap tampil.</h3>
                </div>
                <span className="aside-logo">
                  <img
                    src="/logo-padeco.png"
                    alt="Logo PADECO"
                    width="64"
                    height="64"
                  />
                </span>
              </div>

              <ol className="aside-steps">
                {steps.map((step, index) => (
                  <li key={step.title} className="aside-step">
                    <span className="aside-step-num" aria-hidden="true">
                      0{index + 1}
                    </span>
                    <div>
                      <h4 className="aside-step-title">{step.title}</h4>
                      <p className="aside-step-desc">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="aside-deadline">
                <div className="flex items-start gap-3">
                  <span className="aside-deadline-icon" aria-hidden="true">
                    <CalendarDays size={18} strokeWidth={2.2} />
                  </span>
                  <div>
                    <p className="aside-deadline-label">Batas pengumpulan karya</p>
                    <p className="aside-deadline-date">{deadlineLabel}</p>
                  </div>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <InlineDeadlineStatus deadlineIso={deadlineIso} />
                  <span className="text-[10.5px] font-semibold text-cream/50">
                    Waktu Indonesia Barat
                  </span>
                </div>
              </div>

              <p className="aside-note">
                <Info size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-periwinkle" aria-hidden="true" />
                <span>
                  Satu tim cukup mengirim satu tautan video utama. Data yang sudah dikirim belum
                  dapat diedit dari halaman ini, jadi periksa kembali tautan video, repositori, dan
                  deployment sebelum menekan Kirim Karya.
                </span>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
