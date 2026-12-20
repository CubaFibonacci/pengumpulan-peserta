import express from 'express';
import bcrypt from 'bcrypt';
import { toPublicUser } from '../db/repository.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
  requireAdmin,
} from '../middleware/auth.js';
import { validateLoginPayload } from '../utils/validation.js';

/** Pesan generik untuk SEMUA kegagalan kredensial (tidak membocorkan akun terdaftar/tidak). */
export const GENERIC_LOGIN_ERROR = 'Username atau password salah.';

/**
 * Router autentikasi admin: /api/auth/login, /api/auth/logout, /api/auth/me.
 * @param {{ repo: ReturnType<import('../db/repository.js').createRepository>, config: object, loginRateLimiter: import('express').RequestHandler, requireAuth: import('express').RequestHandler }} deps
 */
export function createAuthRouter({ repo, config, loginRateLimiter, requireAuth }) {
  const router = express.Router();

  // Hash tiruan dengan cost sama seperti akun asli, dipakai saat username tidak ditemukan
  // agar waktu respons tidak membocorkan apakah akun terdaftar.
  const dummyHashPromise = bcrypt.hash('padeco-dummy-password-timing-equalizer', config.bcryptSaltRounds);

  router.post('/login', loginRateLimiter, async (req, res) => {
    const { valid, errors, values } = validateLoginPayload(req.body);
    if (!valid) {
      return res.status(400).json({
        error: 'Data login belum lengkap atau tidak valid.',
        fieldErrors: errors,
      });
    }

    try {
      const user = repo.findUserByIdentifier(values.username);

      if (!user) {
        const dummyHash = await dummyHashPromise;
        await bcrypt.compare(values.password, dummyHash);
        return res.status(401).json({ error: GENERIC_LOGIN_ERROR });
      }

      const passwordMatches = await bcrypt.compare(values.password, user.password_hash);
      if (!passwordMatches) {
        return res.status(401).json({ error: GENERIC_LOGIN_ERROR });
      }

      const token = signAuthToken(user, config);
      setAuthCookie(res, token, config);

      // JWT hanya dikirim lewat cookie HttpOnly; body tidak memuat token.
      return res.status(200).json({ user: toPublicUser(user) });
    } catch (error) {
      console.error('[auth] Gagal memproses login:', error?.message || error);
      return res.status(500).json({ error: 'Terjadi kesalahan pada server. Coba lagi beberapa saat.' });
    }
  });

  router.post('/logout', (req, res) => {
    clearAuthCookie(res, config);
    return res.status(200).json({ message: 'Berhasil keluar.' });
  });

  // Mengecek sesi admin yang sedang aktif. 401 = belum/tidak valid, 403 = bukan admin.
  router.get('/me', requireAuth, requireAdmin, (req, res) => {
    return res.status(200).json({ user: req.user });
  });

  return router;
}
