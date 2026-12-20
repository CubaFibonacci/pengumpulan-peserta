/**
 * Klien HTTP tipis untuk API PADECO 2026.
 *
 * Semua request mengirim cookie sesi (`credentials: 'include'`) karena JWT
 * admin disimpan server di cookie HttpOnly — tidak pernah di localStorage,
 * sessionStorage, atau variabel JavaScript lain yang bisa dibaca halaman.
 */

const RAW_BASE_URL = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : '';
const API_BASE_URL = typeof RAW_BASE_URL === 'string' ? RAW_BASE_URL.replace(/\/+$/, '') : '';

/** Error terstruktur dari API (atau kegagalan jaringan). */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, fieldErrors?: Record<string, string> | null, code?: string | null, cause?: unknown }} [options]
   */
  constructor(message, { status = 0, fieldErrors = null, code = null, cause } = {}) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

/** True bila error berarti sesi tidak valid (401) atau akun tidak berhak (403). */
export function isAuthError(error) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function fallbackMessage(status) {
  if (status === 401) return 'Sesi tidak valid. Silakan masuk kembali.';
  if (status === 403) return 'Akses ditolak. Anda tidak memiliki izin untuk tindakan ini.';
  if (status === 429) return 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.';
  if (status >= 500) return 'Terjadi kesalahan pada server. Coba lagi beberapa saat.';
  return `Permintaan gagal diproses (HTTP ${status}).`;
}

/**
 * Mengirim request JSON ke API.
 *
 * @param {string} path contoh: '/api/submissions'
 * @param {{ method?: string, body?: unknown, signal?: AbortSignal }} [options]
 * @returns {Promise<any>} body JSON yang sudah diparse (atau null bila kosong)
 * @throws {ApiError}
 */
export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const init = {
    method,
    credentials: 'include',
    headers,
    signal,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (cause) {
    if (cause?.name === 'AbortError') throw cause;
    throw new ApiError(
      'Tidak dapat terhubung ke server PADECO. Periksa koneksi internet Anda lalu coba lagi.',
      { status: 0, code: 'NETWORK_ERROR', cause },
    );
  }

  let payload = null;
  try {
    const text = await response.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
  } catch (cause) {
    throw new ApiError('Gagal membaca respons server. Coba lagi beberapa saat.', {
      status: response.status,
      code: 'INVALID_RESPONSE',
      cause,
    });
  }

  if (!response.ok) {
    const message =
      payload && typeof payload.error === 'string' && payload.error.trim()
        ? payload.error
        : fallbackMessage(response.status);
    const fieldErrors =
      payload && payload.fieldErrors && typeof payload.fieldErrors === 'object'
        ? payload.fieldErrors
        : null;

    throw new ApiError(message, { status: response.status, fieldErrors });
  }

  return payload;
}
