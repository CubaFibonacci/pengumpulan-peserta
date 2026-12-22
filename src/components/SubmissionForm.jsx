import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  GitBranch,
  Globe,
  Info,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import { YouTubeIcon } from './BrandIcons';
import { YouTubeThumbnail } from './YouTubeThumbnail';
import { parseMemberNames } from '../utils/members';
import { parseYouTubeUrl } from '../utils/youtube';
import { parseDeploymentUrl, parseGithubUrl } from '../utils/links';

const INITIAL_VALUES = {
  members: '',
  institution: '',
  youtubeUrl: '',
  githubUrl: '',
  deploymentUrl: '',
};
const FIELD_ORDER = ['members', 'institution', 'youtubeUrl', 'githubUrl', 'deploymentUrl'];

/**
 * Validasi satu kolom berdasarkan nilai form terkini.
 * @param {'members' | 'institution' | 'youtubeUrl' | 'githubUrl' | 'deploymentUrl'} field
 * @param {{ members: string, institution: string, youtubeUrl: string, githubUrl: string, deploymentUrl: string }} values
 * @returns {string} pesan error, atau string kosong bila valid
 */
function getFieldError(field, values) {
  if (field === 'members') {
    const names = parseMemberNames(values.members);
    if (!values.members.trim()) return 'Nama anggota atau tim wajib diisi.';
    if (names.length === 0) return 'Tulis minimal satu nama yang valid.';
    if (names.some((name) => name.length > 80)) return 'Setiap nama maksimal 80 karakter.';
    return '';
  }

  if (field === 'institution') {
    const value = values.institution.replace(/\s+/g, ' ').trim();
    if (!value) return 'Asal sekolah atau instansi wajib diisi.';
    if (value.length < 2) return 'Nama sekolah atau instansi terlalu pendek.';
    if (value.length > 100) return 'Nama sekolah atau instansi maksimal 100 karakter.';
    return '';
  }

  if (field === 'youtubeUrl') {
    return parseYouTubeUrl(values.youtubeUrl).error;
  }

  if (field === 'githubUrl') {
    return parseGithubUrl(values.githubUrl).error;
  }

  if (field === 'deploymentUrl') {
    return parseDeploymentUrl(values.deploymentUrl).error;
  }

  return '';
}

/**
 * Formulir pengumpulan karya dengan validasi real-time, pratinjau thumbnail
 * YouTube, dan status pengiriman.
 *
 * @param {{
 *   onSubmit: (payload: {
 *     members: string[],
 *     institution: string,
 *     youtubeUrl: string,
 *     githubUrl: string,
 *     deploymentUrl: string
 *   }) => Promise<object>
 * }} props
 */
export function SubmissionForm({ onSubmit, galleryPublished = false }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const membersRef = useRef(null);
  const institutionRef = useRef(null);
  const youtubeRef = useRef(null);
  const githubRef = useRef(null);
  const deploymentRef = useRef(null);
  const fieldRefs = {
    members: membersRef,
    institution: institutionRef,
    youtubeUrl: youtubeRef,
    githubUrl: githubRef,
    deploymentUrl: deploymentRef,
  };

  const members = useMemo(() => parseMemberNames(values.members), [values.members]);
  const youtube = useMemo(() => parseYouTubeUrl(values.youtubeUrl), [values.youtubeUrl]);
  const github = useMemo(() => parseGithubUrl(values.githubUrl), [values.githubUrl]);
  const deployment = useMemo(() => parseDeploymentUrl(values.deploymentUrl), [values.deploymentUrl]);

  const memberError = touched.members ? errors.members : '';
  const institutionError = touched.institution ? errors.institution : '';
  const youtubeError = touched.youtubeUrl ? errors.youtubeUrl : '';
  const githubError = touched.githubUrl ? errors.githubUrl : '';
  const deploymentError = touched.deploymentUrl ? errors.deploymentUrl : '';

  const handleChange = (field) => (event) => {
    const nextValues = { ...values, [field]: event.target.value };
    setValues(nextValues);
    setSubmitError('');

    if (touched[field]) {
      setErrors((previous) => ({ ...previous, [field]: getFieldError(field, nextValues) }));
    }
  };

  const handleBlur = (field) => () => {
    setTouched((previous) => ({ ...previous, [field]: true }));
    setErrors((previous) => ({ ...previous, [field]: getFieldError(field, values) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {};
    FIELD_ORDER.forEach((field) => {
      const message = getFieldError(field, values);
      if (message) nextErrors[field] = message;
    });

    const allTouched = {};
    FIELD_ORDER.forEach((field) => {
      allTouched[field] = true;
    });
    setTouched(allTouched);
    setErrors(nextErrors);
    setSubmitError('');

    const firstInvalidField = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstInvalidField) {
      fieldRefs[firstInvalidField].current?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmit({
        members,
        institution: values.institution.replace(/\s+/g, ' ').trim(),
        youtubeUrl: youtube.canonicalUrl,
        githubUrl: github.url,
        deploymentUrl: deployment.url,
      });

      setValues(INITIAL_VALUES);
      setTouched({});
      setErrors({});
    } catch (error) {
      if (error && typeof error === 'object' && error.fieldErrors) {
        const fieldErrors = error.fieldErrors;
        setErrors((previous) => ({ ...previous, ...fieldErrors }));
        setTouched(allTouched);
        const firstInvalid = FIELD_ORDER.find((field) => fieldErrors[field]);
        if (firstInvalid) fieldRefs[firstInvalid].current?.focus();
      } else {
        setSubmitError(
          error instanceof Error && error.message
            ? error.message
            : 'Maaf, karya belum berhasil dikirim. Coba beberapa saat lagi.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="form-card" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-navy-900/8 pb-6">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-navy-700">
            <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
            Formulir pengiriman
          </p>
          <h3 className="mt-2 text-[22px] font-extrabold tracking-[-0.03em] text-navy-950 sm:text-2xl">
            Isi data karyamu
          </h3>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-muted">
            Lima kolom wajib, sekitar satu menit selesai.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-navy-900/10 bg-cream/70 px-3 py-1.5 text-[11px] font-bold text-navy-800">
          <Clock size={13} strokeWidth={2.3} aria-hidden="true" />± 1 menit
        </span>
      </div>

      <div className="mt-7 space-y-7">
        {/* 1. Nama Anggota / Tim */}
        <div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="members" className="field-label">
              <span className="field-index" aria-hidden="true">
                1
              </span>
              Nama Anggota / Tim
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
            <span
              className={`text-[11px] font-bold ${members.length > 0 ? 'text-navy-700' : 'text-muted/80'}`}
              aria-live="polite"
            >
              {members.length > 0 ? `${members.length} nama dikenali` : 'Wajib diisi'}
            </span>
          </div>

          <textarea
            id="members"
            ref={membersRef}
            name="members"
            rows={3}
            maxLength={280}
            value={values.members}
            onChange={handleChange('members')}
            onBlur={handleBlur('members')}
            readOnly={isSubmitting}
            required
            placeholder={'Contoh:\nTim Nusantara Creative\nRaka Pratama, Salsabila Putri'}
            className={`field-textarea ${memberError ? 'has-error' : ''}`}
            aria-invalid={Boolean(memberError)}
            aria-describedby={`members-help${memberError ? ' members-error' : ''}`}
          />

          {members.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Nama yang dikenali dari isian">
              {members.map((name, index) => (
                <span
                  key={`${name}-${index}`}
                  className={`member-chip ${index === 0 ? 'is-lead' : ''}`}
                  title={name}
                >
                  {name}
                </span>
              ))}
            </div>
          )}

          <p id="members-help" className="field-helper">
            Tulis nama tim di baris pertama (opsional), lalu nama anggota. Pisahkan dengan koma
            atau baris baru.
          </p>

          {memberError && (
            <p id="members-error" className="field-error" role="alert">
              <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>{memberError}</span>
            </p>
          )}
        </div>

        {/* 2. Asal Sekolah / Instansi */}
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <label htmlFor="institution" className="field-label">
              <span className="field-index" aria-hidden="true">
                2
              </span>
              Asal Sekolah / Instansi
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
          </div>

          <div className="relative">
            <Building2
              size={18}
              strokeWidth={2.1}
              className="field-icon"
              aria-hidden="true"
            />
            <input
              id="institution"
              ref={institutionRef}
              name="institution"
              type="text"
              maxLength={100}
              autoComplete="organization"
              value={values.institution}
              onChange={handleChange('institution')}
              onBlur={handleBlur('institution')}
              readOnly={isSubmitting}
              required
              placeholder="Contoh: SMAN 1 Cilegon"
              className={`field-input ${institutionError ? 'has-error' : ''}`}
              aria-invalid={Boolean(institutionError)}
              aria-describedby={`institution-help${institutionError ? ' institution-error' : ''}`}
            />
          </div>

          <p id="institution-help" className="field-helper">
            Nama sekolah, kampus, atau instansi asalmu.
          </p>

          {institutionError && (
            <p id="institution-error" className="field-error" role="alert">
              <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>{institutionError}</span>
            </p>
          )}
        </div>

        {/* 3. Link YouTube Karya */}
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <label htmlFor="youtubeUrl" className="field-label">
              <span className="field-index" aria-hidden="true">
                3
              </span>
              Link YouTube Karya
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
          </div>

          <div className="relative">
            <YouTubeIcon size={19} strokeWidth={2} className="field-icon" />
            <input
              id="youtubeUrl"
              ref={youtubeRef}
              name="youtubeUrl"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck="false"
              maxLength={500}
              value={values.youtubeUrl}
              onChange={handleChange('youtubeUrl')}
              onBlur={handleBlur('youtubeUrl')}
              readOnly={isSubmitting}
              required
              placeholder="https://www.youtube.com/watch?v=..."
              className={`field-input ${youtubeError ? 'has-error' : ''}`}
              aria-invalid={Boolean(youtubeError)}
              aria-describedby={`youtube-help${youtubeError ? ' youtube-error' : ''}`}
            />
            {youtube.valid && (
              <span className="field-valid-icon" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
            )}
          </div>

          {youtubeError && (
            <p id="youtube-error" className="field-error" role="alert">
              <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>{youtubeError}</span>
            </p>
          )}

          {youtube.valid && (
            <div className="yt-preview" aria-live="polite">
              <div className="yt-preview-thumb">
                <YouTubeThumbnail
                  key={youtube.videoId}
                  videoId={youtube.videoId}
                  loading="eager"
                  className="h-full w-full object-cover"
                />
                <span className="yt-preview-play" aria-hidden="true">
                  <Play size={11} fill="currentColor" strokeWidth={0} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-extrabold text-navy-950">
                  Link valid — pratinjau video siap
                </p>
                <p className="mt-0.5 truncate text-[11.5px] font-semibold text-muted">
                  Video ID: {youtube.videoId}
                </p>
              </div>
              <CheckCircle2
                size={21}
                strokeWidth={2.2}
                className="hidden shrink-0 text-navy-700 sm:block"
                aria-hidden="true"
              />
            </div>
          )}

          <p id="youtube-help" className="field-helper">
            Tempel tautan video YouTube (format watch, youtu.be, atau Shorts). Pastikan video
            dapat diakses publik atau unlisted.
          </p>
        </div>

        {/* 4. Link Repository GitHub */}
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <label htmlFor="githubUrl" className="field-label">
              <span className="field-index" aria-hidden="true">
                4
              </span>
              Link Repository GitHub
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
          </div>

          <div className="relative">
            <GitBranch
              size={18}
              strokeWidth={2.1}
              className="field-icon"
              aria-hidden="true"
            />
            <input
              id="githubUrl"
              ref={githubRef}
              name="githubUrl"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck="false"
              maxLength={500}
              value={values.githubUrl}
              onChange={handleChange('githubUrl')}
              onBlur={handleBlur('githubUrl')}
              readOnly={isSubmitting}
              required
              placeholder="https://github.com/username/repo"
              className={`field-input ${githubError ? 'has-error' : ''}`}
              aria-invalid={Boolean(githubError)}
              aria-describedby={`github-help${githubError ? ' github-error' : ''}`}
            />
            {github.valid && (
              <span className="field-valid-icon" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
            )}
          </div>

          {githubError && (
            <p id="github-error" className="field-error" role="alert">
              <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>{githubError}</span>
            </p>
          )}

          <p id="github-help" className="field-helper">
            Tempel tautan repositori kode karyamu di GitHub (format
            https://github.com/username/repo). Pastikan repositori dapat diakses publik.
          </p>
        </div>

        {/* 5. Link Deployment / Demo Live */}
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <label htmlFor="deploymentUrl" className="field-label">
              <span className="field-index" aria-hidden="true">
                5
              </span>
              Link Deployment / Demo Live
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
          </div>

          <div className="relative">
            <Globe size={18} strokeWidth={2.1} className="field-icon" aria-hidden="true" />
            <input
              id="deploymentUrl"
              ref={deploymentRef}
              name="deploymentUrl"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck="false"
              maxLength={500}
              value={values.deploymentUrl}
              onChange={handleChange('deploymentUrl')}
              onBlur={handleBlur('deploymentUrl')}
              readOnly={isSubmitting}
              required
              placeholder="https://nama-aplikasi.vercel.app"
              className={`field-input ${deploymentError ? 'has-error' : ''}`}
              aria-invalid={Boolean(deploymentError)}
              aria-describedby={`deployment-help${deploymentError ? ' deployment-error' : ''}`}
            />
            {deployment.valid && (
              <span className="field-valid-icon" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
            )}
          </div>

          {deploymentError && (
            <p id="deployment-error" className="field-error" role="alert">
              <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>{deploymentError}</span>
            </p>
          )}

          <p id="deployment-help" className="field-helper">
            Tempel tautan aplikasi yang sudah di-deploy dan bisa langsung dicoba juri (mis.
            Vercel, Netlify, Railway, atau hosting lain). Bukan alamat localhost.
          </p>
        </div>
      </div>

      {submitError && (
        <div className="form-alert" role="alert">
          <AlertCircle size={17} strokeWidth={2.3} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{submitError}</p>
        </div>
      )}

      <div className="mt-7 flex flex-col-reverse gap-4 border-t border-navy-900/8 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex max-w-[310px] items-start gap-2 text-xs font-medium leading-relaxed text-muted">
          <Info size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-navy-700" aria-hidden="true" />
          <span>
            {galleryPublished
              ? 'Karya yang dikirim akan tampil publik di galeri. Periksa kembali tautan sebelum mengirim.'
              : 'Karya yang dikirim diterima panitia dan dipublikasikan setelah penilaian selesai. Periksa kembali tautan sebelum mengirim.'}
          </span>
        </p>

        <button
          type="submit"
          className="btn btn-primary group w-full shrink-0 sm:w-auto sm:min-w-[196px]"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span className="btn-spinner" aria-hidden="true" />
              <span>Mengirim Karya...</span>
            </>
          ) : (
            <>
              <span>Kirim Karya</span>
              <span className="btn-icon-chip bg-cream text-navy-900 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
                <Send size={14} strokeWidth={2.5} aria-hidden="true" />
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
