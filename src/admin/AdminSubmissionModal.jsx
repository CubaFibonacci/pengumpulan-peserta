import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  GitBranch,
  Globe,
  Info,
  Pencil,
  Plus,
  Save,
  X,
} from 'lucide-react';
import { YouTubeIcon } from '../components/BrandIcons';
import { YouTubeThumbnail } from '../components/YouTubeThumbnail';
import { formatDateTimeId } from '../utils/format';
import { parseDeploymentUrl, parseGithubUrl } from '../utils/links';
import { parseMemberNames } from '../utils/members';
import { useModalTransition } from '../hooks/useModalTransition';
import { parseYouTubeUrl } from '../utils/youtube';
import { useDialogFocusTrap } from './useDialogFocusTrap';

const FIELD_ORDER = ['members', 'institution', 'youtubeUrl', 'githubUrl', 'deploymentUrl'];
const ALL_TOUCHED = {
  members: true,
  institution: true,
  youtubeUrl: true,
  githubUrl: true,
  deploymentUrl: true,
};

function getInitialValues(mode, submission) {
  if (mode === 'edit' && submission) {
    return {
      members: submission.members.join('\n'),
      institution: submission.institution,
      youtubeUrl: submission.youtubeUrl,
      githubUrl: submission.githubUrl ?? '',
      deploymentUrl: submission.deploymentUrl ?? '',
    };
  }

  return {
    members: '',
    institution: '',
    youtubeUrl: '',
    githubUrl: '',
    deploymentUrl: '',
  };
}

/**
 * Validasi satu kolom berdasarkan nilai form terkini.
 * Aturan sama dengan formulir publik agar data tetap konsisten.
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
 * Modal tambah/edit karya peserta untuk admin.
 *
 * @param {{
 *   mode: 'add' | 'edit',
 *   submission?: object | null,
 *   onClose: () => void,
 *   onSave: (payload: {
 *     members: string[],
 *     institution: string,
 *     youtubeUrl: string,
 *     githubUrl: string,
 *     deploymentUrl: string
 *   }) => Promise<object>
 * }} props
 */
export function AdminSubmissionModal({ mode, submission = null, onClose, onSave }) {
  const isEdit = mode === 'edit';
  const [values, setValues] = useState(() => getInitialValues(mode, submission));
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const panelRef = useRef(null);
  const membersRef = useRef(null);
  const institutionRef = useRef(null);
  const youtubeRef = useRef(null);
  const githubRef = useRef(null);
  const deploymentRef = useRef(null);
  const canCloseRef = useRef(true);
  const fieldRefs = {
    members: membersRef,
    institution: institutionRef,
    youtubeUrl: youtubeRef,
    githubUrl: githubRef,
    deploymentUrl: deploymentRef,
  };
  const { isClosing, requestClose } = useModalTransition(onClose);

  const requestDismiss = () => {
    if (isSaving) return;
    requestClose();
  };

  useDialogFocusTrap({
    panelRef,
    initialFocusRef: membersRef,
    onClose: requestDismiss,
    canCloseRef,
  });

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
    setSaveError('');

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
    if (isSaving) return;

    const nextErrors = {};
    FIELD_ORDER.forEach((field) => {
      const message = getFieldError(field, values);
      if (message) nextErrors[field] = message;
    });

    setTouched(ALL_TOUCHED);
    setErrors(nextErrors);
    setSaveError('');

    const firstInvalidField = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstInvalidField) {
      fieldRefs[firstInvalidField].current?.focus();
      return;
    }

    canCloseRef.current = false;
    setIsSaving(true);

    try {
      await onSave({
        members,
        institution: values.institution.replace(/\s+/g, ' ').trim(),
        youtubeUrl: youtube.canonicalUrl,
        githubUrl: github.url,
        deploymentUrl: deployment.url,
      });
      canCloseRef.current = true;
      requestClose();
    } catch (error) {
      canCloseRef.current = true;
      setIsSaving(false);

      if (error && typeof error === 'object' && error.fieldErrors) {
        const fieldErrors = error.fieldErrors;
        setErrors((previous) => ({ ...previous, ...fieldErrors }));
        setTouched(ALL_TOUCHED);
        const firstInvalid = FIELD_ORDER.find((field) => fieldErrors[field]);
        if (firstInvalid) fieldRefs[firstInvalid].current?.focus();
      } else {
        setSaveError(
          error instanceof Error && error.message
            ? error.message
            : 'Maaf, karya belum berhasil disimpan. Coba beberapa saat lagi.',
        );
      }
    }
  };

  return createPortal(
    <div
      className={`adm-overlay adm-modal ${isClosing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestDismiss();
      }}
    >
      <div
        ref={panelRef}
        className="adm-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="adm-editor-title"
      >
        <form className="adm-modal-form" onSubmit={handleSubmit} noValidate aria-busy={isSaving}>
          <div className="adm-modal-head">
            <div className="adm-modal-head-main">
              <span className="adm-modal-icon" aria-hidden="true">
                {isEdit ? <Pencil size={19} strokeWidth={2.2} /> : <Plus size={20} strokeWidth={2.5} />}
              </span>
              <div className="min-w-0">
                <p className="adm-eyebrow">{isEdit ? 'Edit Karya' : 'Karya Baru'}</p>
                <h2 id="adm-editor-title" className="adm-modal-title">
                  {isEdit ? 'Edit Karya Peserta' : 'Tambah Karya Baru'}
                </h2>
                <p className="adm-modal-sub">
                  {isEdit
                    ? 'Perbarui data karya lalu simpan perubahan.'
                    : 'Isi lima kolom berikut untuk menambahkan karya ke galeri publik.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="adm-modal-close"
              onClick={requestDismiss}
              disabled={isSaving}
              aria-label="Tutup formulir karya"
            >
              <X size={19} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="adm-modal-body">
            {/* 1. Nama Anggota / Tim */}
            <div className="adm-field">
              <div className="adm-label-row">
                <label htmlFor="adm-edit-members" className="adm-label">
                  Nama Anggota / Tim <span className="adm-required" aria-hidden="true">*</span>
                </label>
                <span
                  className={`adm-label-meta ${members.length > 0 ? 'is-valid' : ''}`}
                  aria-live="polite"
                >
                  {members.length > 0 ? `${members.length} nama dikenali` : 'Wajib diisi'}
                </span>
              </div>
              <textarea
                id="adm-edit-members"
                ref={membersRef}
                name="members"
                rows={3}
                maxLength={280}
                value={values.members}
                onChange={handleChange('members')}
                onBlur={handleBlur('members')}
                readOnly={isSaving}
                required
                placeholder={'Contoh:\nTim Nusantara Creative\nRaka Pratama, Salsabila Putri'}
                className={`adm-textarea ${memberError ? 'has-error' : ''}`}
                aria-invalid={Boolean(memberError)}
                aria-describedby={`adm-edit-members-help${memberError ? ' adm-edit-members-error' : ''}`}
              />
              {members.length > 0 && (
                <div className="adm-chips" aria-label="Nama yang dikenali dari isian">
                  {members.map((name, index) => (
                    <span
                      key={`${name}-${index}`}
                      className={`adm-chip ${index === 0 ? 'is-lead' : ''}`}
                      title={name}
                    >
                      {name}
                    </span>
                  ))}
                </div>
              )}
              <p id="adm-edit-members-help" className="adm-helper">
                Tulis nama tim di baris pertama (opsional), lalu nama anggota. Pisahkan dengan koma
                atau baris baru. Nama pertama menjadi judul karya di galeri.
              </p>
              {memberError && (
                <p id="adm-edit-members-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{memberError}</span>
                </p>
              )}
            </div>

            {/* 2. Asal Sekolah / Instansi */}
            <div className="adm-field">
              <label htmlFor="adm-edit-institution" className="adm-label">
                Asal Sekolah / Instansi <span className="adm-required" aria-hidden="true">*</span>
              </label>
              <div className="adm-input-wrap">
                <Building2 size={17} strokeWidth={2.1} className="adm-input-icon" aria-hidden="true" />
                <input
                  id="adm-edit-institution"
                  ref={institutionRef}
                  name="institution"
                  type="text"
                  maxLength={100}
                  autoComplete="organization"
                  value={values.institution}
                  onChange={handleChange('institution')}
                  onBlur={handleBlur('institution')}
                  readOnly={isSaving}
                  required
                  placeholder="Contoh: SMAN 1 Cilegon"
                  className={`adm-input has-icon ${institutionError ? 'has-error' : ''}`}
                  aria-invalid={Boolean(institutionError)}
                  aria-describedby={`adm-edit-institution-help${
                    institutionError ? ' adm-edit-institution-error' : ''
                  }`}
                />
              </div>
              <p id="adm-edit-institution-help" className="adm-helper">
                Nama sekolah, kampus, atau instansi asal peserta (2–100 karakter).
              </p>
              {institutionError && (
                <p id="adm-edit-institution-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{institutionError}</span>
                </p>
              )}
            </div>

            {/* 3. Link YouTube Karya */}
            <div className="adm-field">
              <label htmlFor="adm-edit-youtube" className="adm-label">
                Link YouTube Karya <span className="adm-required" aria-hidden="true">*</span>
              </label>
              <div className="adm-input-wrap">
                <YouTubeIcon size={18} strokeWidth={2} className="adm-input-icon" />
                <input
                  id="adm-edit-youtube"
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
                  readOnly={isSaving}
                  required
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={`adm-input has-icon has-trailing ${youtubeError ? 'has-error' : ''}`}
                  aria-invalid={Boolean(youtubeError)}
                  aria-describedby={`adm-edit-youtube-help${
                    youtubeError ? ' adm-edit-youtube-error' : ''
                  }`}
                />
                {youtube.valid && (
                  <span className="adm-input-check" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
              </div>

              {youtube.valid && (
                <div className="adm-preview" aria-live="polite">
                  <span className="adm-preview-thumb">
                    <YouTubeThumbnail
                      key={youtube.videoId}
                      videoId={youtube.videoId}
                      alt=""
                      loading="eager"
                      className="adm-thumb-img"
                    />
                  </span>
                  <span className="adm-preview-info">
                    <span className="adm-preview-title">Link valid — pratinjau video siap</span>
                    <span className="adm-preview-meta">ID video: {youtube.videoId}</span>
                  </span>
                  <CheckCircle2
                    size={20}
                    strokeWidth={2.2}
                    className="adm-preview-check"
                    aria-hidden="true"
                  />
                </div>
              )}

              {youtubeError && (
                <p id="adm-edit-youtube-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{youtubeError}</span>
                </p>
              )}

              <p id="adm-edit-youtube-help" className="adm-helper">
                Tempel tautan video YouTube (watch, youtu.be, Shorts, embed, atau live). Pastikan
                video dapat diakses publik atau unlisted.
              </p>
            </div>

            {/* 4. Link Repository GitHub */}
            <div className="adm-field">
              <label htmlFor="adm-edit-github" className="adm-label">
                Link Repository GitHub <span className="adm-required" aria-hidden="true">*</span>
              </label>
              <div className="adm-input-wrap">
                <GitBranch size={17} strokeWidth={2.1} className="adm-input-icon" aria-hidden="true" />
                <input
                  id="adm-edit-github"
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
                  readOnly={isSaving}
                  required
                  placeholder="https://github.com/username/repo"
                  className={`adm-input has-icon has-trailing ${githubError ? 'has-error' : ''}`}
                  aria-invalid={Boolean(githubError)}
                  aria-describedby={`adm-edit-github-help${
                    githubError ? ' adm-edit-github-error' : ''
                  }`}
                />
                {github.valid && (
                  <span className="adm-input-check" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
              </div>
              {githubError && (
                <p id="adm-edit-github-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{githubError}</span>
                </p>
              )}
              <p id="adm-edit-github-help" className="adm-helper">
                Tempel tautan repositori kode karya di GitHub (format
                https://github.com/username/repo). Pastikan repositori dapat diakses publik.
              </p>
            </div>

            {/* 5. Link Deployment / Demo Live */}
            <div className="adm-field">
              <label htmlFor="adm-edit-deployment" className="adm-label">
                Link Deployment / Demo Live <span className="adm-required" aria-hidden="true">*</span>
              </label>
              <div className="adm-input-wrap">
                <Globe size={17} strokeWidth={2.1} className="adm-input-icon" aria-hidden="true" />
                <input
                  id="adm-edit-deployment"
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
                  readOnly={isSaving}
                  required
                  placeholder="https://nama-aplikasi.vercel.app"
                  className={`adm-input has-icon has-trailing ${deploymentError ? 'has-error' : ''}`}
                  aria-invalid={Boolean(deploymentError)}
                  aria-describedby={`adm-edit-deployment-help${
                    deploymentError ? ' adm-edit-deployment-error' : ''
                  }`}
                />
                {deployment.valid && (
                  <span className="adm-input-check" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
              </div>
              {deploymentError && (
                <p id="adm-edit-deployment-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{deploymentError}</span>
                </p>
              )}
              <p id="adm-edit-deployment-help" className="adm-helper">
                Tempel tautan aplikasi yang sudah di-deploy dan bisa langsung dicoba juri (mis.
                Vercel, Netlify, Railway, atau hosting lain). Bukan alamat localhost.
              </p>
            </div>

            {isEdit && submission && (
              <p className="adm-form-note">
                <Info size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-navy-700" aria-hidden="true" />
                <span>
                  Perubahan langsung diterapkan di galeri publik server. Waktu unggah karya tetap{' '}
                  {formatDateTimeId(submission.createdAt)}.
                </span>
              </p>
            )}

            {saveError && (
              <div className="adm-form-alert" role="alert">
                <AlertCircle size={17} strokeWidth={2.3} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>{saveError}</p>
              </div>
            )}
          </div>

          <div className="adm-modal-foot">
            <button
              type="button"
              className="adm-btn adm-btn-secondary"
              onClick={requestDismiss}
              disabled={isSaving}
            >
              Batal
            </button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={isSaving}>
              {isSaving ? (
                <>
                  <span className="adm-spinner" aria-hidden="true" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save size={15} strokeWidth={2.4} aria-hidden="true" />
                  <span>{isEdit ? 'Simpan Perubahan' : 'Simpan Karya'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
