import { CalendarDays, Info, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { InlineDeadlineStatus } from './Countdown';
import { SubmissionForm } from './SubmissionForm';

const STEPS = [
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
    title: 'Kirim dan tampil di galeri',
    description:
      'Tekan Kirim Karya. Karyamu langsung masuk ke galeri publik dan bisa ditonton oleh semua peserta.',
  },
];

/**
 * Bagian formulir pengumpulan: kartu formulir + panel panduan berwarna navy.
 */
export function SubmissionSection({ onCreate }) {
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
            Satu formulir, lima isian. Setelah dikirim, karyamu langsung tampil di galeri publik
            dan bisa ditonton semua peserta.
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-8">
          <div className="min-w-0" data-reveal>
            <SubmissionForm onSubmit={onCreate} />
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
                {STEPS.map((step, index) => (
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
                    <p className="aside-deadline-date">{APP_CONFIG.deadlineLabel}</p>
                  </div>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <InlineDeadlineStatus />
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
