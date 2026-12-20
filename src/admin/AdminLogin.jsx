import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  Files,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { ApiError } from '../services/api';
import { loginAdmin } from '../services/authService';

const HIGHLIGHTS = [
  {
    icon: BarChart3,
    title: 'Ringkasan yang hidup',
    text: 'Pantau statistik, tren pengumpulan 7 hari, dan institusi paling aktif.',
  },
  {
    icon: Files,
    title: 'Kelola karya dengan cepat',
    text: 'Cari, sunting, sembunyikan, atau ekspor data karya dalam hitungan detik.',
  },
  {
    icon: Sparkles,
    title: 'Tetap terhubung ke galeri',
    text: 'Setiap perubahan langsung tersimpan di server dan tampil di galeri publik untuk semua pengunjung.',
  },
];

function getErrorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function pickCredentialErrors(fieldErrors) {
  if (!fieldErrors || typeof fieldErrors !== 'object') return {};
  const picked = {};
  if (typeof fieldErrors.username === 'string') picked.username = fieldErrors.username;
  if (typeof fieldErrors.password === 'string') picked.password = fieldErrors.password;
  return picked;
}

/**
 * Halaman login dashboard admin.
 *
 * Formulir mengirim username/email + password ke `POST /api/auth/login`.
 * Server yang memverifikasi kredensial, peran admin, dan memasang cookie sesi
 * HttpOnly — tidak ada pengecekan password atau hak akses di sisi browser.
 *
 * @param {{
 *   onAuthenticated: (user: object) => void,
 *   notice?: { tone?: 'warning' | 'error' | 'info', title?: string, message: string } | null,
 *   onDismissNotice?: () => void,
 * }} props
 */
export function AdminLogin({ onAuthenticated, notice = null, onDismissNotice }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    usernameRef.current?.focus({ preventScroll: true });
  }, []);

  const focusFirstInvalid = (errors) => {
    if (errors.username) {
      usernameRef.current?.focus();
    } else if (errors.password) {
      passwordRef.current?.focus();
      passwordRef.current?.select();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isChecking) return;

    const trimmedUsername = username.trim();
    const nextErrors = {};
    if (!trimmedUsername) nextErrors.username = 'Username atau email wajib diisi.';
    if (!password) nextErrors.password = 'Password wajib diisi.';

    setFieldErrors(nextErrors);
    setFormError('');

    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid(nextErrors);
      return;
    }

    setIsChecking(true);

    try {
      const user = await loginAdmin({ username: trimmedUsername, password });
      onAuthenticated(user);
    } catch (error) {
      setIsChecking(false);

      if (error instanceof ApiError && error.fieldErrors) {
        const credentialErrors = pickCredentialErrors(error.fieldErrors);
        if (Object.keys(credentialErrors).length > 0) {
          setFieldErrors(credentialErrors);
          focusFirstInvalid(credentialErrors);
          return;
        }
      }

      setFormError(getErrorMessage(error, 'Gagal masuk ke dashboard. Coba beberapa saat lagi.'));
      passwordRef.current?.focus();
      passwordRef.current?.select();
    }
  };

  const noticeTone = notice?.tone === 'error' ? 'error' : notice?.tone === 'info' ? 'info' : 'warning';

  return (
    <div className="adm-login">
      {/* Panel merek (desktop) */}
      <section className="adm-login-brand" aria-label={`Tentang dashboard ${APP_CONFIG.eventName}`}>
        <span className="adm-login-orbit adm-login-orbit-1" aria-hidden="true" />
        <span className="adm-login-orbit adm-login-orbit-2" aria-hidden="true" />
        <span className="adm-login-dots" aria-hidden="true" />

        <div className="adm-login-brand-top">
          <span className="adm-login-logo">
            <img src="/logo-padeco.png" alt="Logo PADECO" width="64" height="64" />
          </span>
          <span>
            <span className="adm-login-brand-name">
              PADECO <span>2026</span>
            </span>
            <span className="adm-login-brand-sub">Dashboard Admin</span>
          </span>
        </div>

        <div className="adm-login-brand-body">
          <p className="adm-login-eyebrow">
            <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
            Panel Pengelolaan Karya
          </p>
          <h1 className="adm-login-headline">
            Kelola karya peserta
            <br />
            dari satu tempat.
          </h1>
          <p className="adm-login-lead">
            Dashboard internal {APP_CONFIG.eventName} untuk memantau pengumpulan, merapikan data
            karya, dan menjaga galeri publik tetap mutakhir.
          </p>

          <ul className="adm-login-highlights">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title}>
                  <span className="adm-login-highlight-icon" aria-hidden="true">
                    <Icon size={17} strokeWidth={2.1} />
                  </span>
                  <span>
                    <strong>{item.title}</strong>
                    <span>{item.text}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="adm-login-brand-foot">
          © 2026 {APP_CONFIG.eventName} · {APP_CONFIG.organizer}
        </p>
      </section>

      {/* Panel formulir */}
      <section className="adm-login-panel" aria-labelledby="admin-login-title">
        <div className="adm-login-mobile-brand">
          <span className="adm-login-logo">
            <img src="/logo-padeco.png" alt="Logo PADECO" width="48" height="48" />
          </span>
          <span>
            <span className="adm-login-brand-name">
              PADECO <span>2026</span>
            </span>
            <span className="adm-login-brand-sub">Dashboard Admin</span>
          </span>
        </div>

        <div className="adm-login-card">
          <span className="adm-login-lock" aria-hidden="true">
            <LockKeyhole size={22} strokeWidth={2.1} />
          </span>
          <p className="adm-eyebrow">Akses terbatas</p>
          <h2 id="admin-login-title" className="adm-login-title">
            Masuk ke Dashboard Admin
          </h2>
          <p className="adm-login-sub">
            Masuk dengan akun admin untuk melihat ringkasan dan mengelola karya {APP_CONFIG.eventName}.
          </p>

          {notice?.message && (
            <div
              className={`adm-login-notice is-${noticeTone}`}
              role={noticeTone === 'error' ? 'alert' : 'status'}
            >
              <AlertCircle size={17} strokeWidth={2.3} className="adm-login-notice-icon" aria-hidden="true" />
              <div className="adm-login-notice-body">
                {notice.title && <p className="adm-login-notice-title">{notice.title}</p>}
                <p className="adm-login-notice-text">{notice.message}</p>
              </div>
              {onDismissNotice && (
                <button
                  type="button"
                  className="adm-login-notice-close"
                  onClick={onDismissNotice}
                  aria-label="Tutup pemberitahuan"
                >
                  <X size={15} strokeWidth={2.4} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <form className="adm-login-form" onSubmit={handleSubmit} noValidate aria-busy={isChecking}>
            <div className="adm-field">
              <label htmlFor="admin-username" className="adm-label">
                Username atau Email
              </label>
              <div className={`adm-login-input-wrap ${fieldErrors.username ? 'has-error' : ''}`}>
                <User
                  size={17}
                  strokeWidth={2.1}
                  className="adm-input-icon"
                  aria-hidden="true"
                />
                <input
                  ref={usernameRef}
                  id="admin-username"
                  name="username"
                  type="text"
                  className="adm-input adm-login-input"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((previous) => ({ ...previous, username: '' }));
                    }
                    if (formError) setFormError('');
                  }}
                  placeholder="Masukkan username atau email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  maxLength={254}
                  disabled={isChecking}
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? 'admin-username-error' : undefined}
                />
              </div>

              {fieldErrors.username && (
                <p id="admin-username-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{fieldErrors.username}</span>
                </p>
              )}
            </div>

            <div className="adm-field">
              <label htmlFor="admin-password" className="adm-label">
                Password
              </label>
              <div className={`adm-login-input-wrap ${fieldErrors.password ? 'has-error' : ''}`}>
                <LockKeyhole
                  size={17}
                  strokeWidth={2.1}
                  className="adm-input-icon"
                  aria-hidden="true"
                />
                <input
                  ref={passwordRef}
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="adm-input adm-login-input"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((previous) => ({ ...previous, password: '' }));
                    }
                    if (formError) setFormError('');
                  }}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  maxLength={200}
                  disabled={isChecking}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'admin-password-error' : undefined}
                />
                <button
                  type="button"
                  className="adm-login-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                  disabled={isChecking}
                >
                  {showPassword ? (
                    <EyeOff size={17} strokeWidth={2.1} aria-hidden="true" />
                  ) : (
                    <Eye size={17} strokeWidth={2.1} aria-hidden="true" />
                  )}
                </button>
              </div>

              {fieldErrors.password && (
                <p id="admin-password-error" className="adm-error" role="alert">
                  <AlertCircle size={14} strokeWidth={2.4} aria-hidden="true" />
                  <span>{fieldErrors.password}</span>
                </p>
              )}
            </div>

            {formError && (
              <div className="adm-form-alert" role="alert">
                <AlertCircle size={17} strokeWidth={2.3} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>{formError}</p>
              </div>
            )}

            <button
              type="submit"
              className="adm-btn adm-btn-primary adm-login-submit"
              disabled={isChecking}
            >
              {isChecking ? (
                <>
                  <span className="adm-spinner" aria-hidden="true" />
                  <span>Memeriksa kredensial...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Dashboard</span>
                  <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="adm-login-security">
            <ShieldCheck size={15} strokeWidth={2.1} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Kredensial diverifikasi oleh server. Password tidak pernah disimpan di browser, dan
              token sesi berada di cookie HttpOnly yang tidak dapat dibaca JavaScript.
            </span>
          </p>

          <a href={import.meta.env.BASE_URL} className="adm-login-back">
            <ArrowLeft size={15} strokeWidth={2.4} aria-hidden="true" />
            <span>Kembali ke situs publik</span>
          </a>
        </div>

        <p className="adm-login-copyright">
          © 2026 {APP_CONFIG.eventName} · {APP_CONFIG.organizer}
        </p>
      </section>
    </div>
  );
}
