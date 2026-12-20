import { ApiError, apiRequest } from './api';

/**
 * Layanan autentikasi admin. Seluruh verifikasi kredensial dan hak akses
 * dilakukan backend; modul ini hanya mengirim request dan membaca respons.
 * Token JWT tidak pernah dikembalikan ke JavaScript — server memasangnya di
 * cookie HttpOnly.
 */

/**
 * Masuk sebagai admin: POST /api/auth/login, lalu verifikasi sesi dengan
 * GET /api/auth/me (yang juga menolak akun non-admin dengan 403).
 *
 * @param {{ username: string, password: string }} credentials
 * @returns {Promise<{ id: number, username: string, email: string, role: string, createdAt: string }>}
 */
export async function loginAdmin({ username, password }) {
  await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });

  try {
    return await fetchCurrentAdmin();
  } catch (error) {
    // Akun terautentikasi tetapi bukan admin (403) atau cookie gagal dipakai:
    // bersihkan sesi setengah jadi agar tidak tertinggal di browser.
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      await logoutAdmin().catch(() => {});
    }
    throw error;
  }
}

/**
 * Mengakhiri sesi admin di server (cookie HttpOnly dihapus).
 * @returns {Promise<void>}
 */
export async function logoutAdmin() {
  await apiRequest('/api/auth/logout', { method: 'POST' });
}

/**
 * Memeriksa sesi admin yang sedang aktif lewat GET /api/auth/me.
 * Melempar ApiError (401/403) bila belum masuk atau bukan admin.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ id: number, username: string, email: string, role: string, createdAt: string }>}
 */
export async function fetchCurrentAdmin({ signal } = {}) {
  const payload = await apiRequest('/api/auth/me', { signal });
  return payload?.user ?? null;
}
