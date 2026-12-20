import jwt from 'jsonwebtoken';

/**
 * Opsi cookie untuk JWT: HttpOnly, Secure (production), SameSite strict/lax.
 * Tidak ada token yang dikirim lewat body response sehingga JavaScript klien
 * tidak pernah bisa membaca/menyimpannya ke localStorage/sessionStorage.
 */
function baseCookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: config.cookiePath,
  };
}

/** Memasang cookie sesi admin berisi JWT. */
export function setAuthCookie(res, token, config) {
  res.cookie(config.cookieName, token, {
    ...baseCookieOptions(config),
    maxAge: config.jwtExpiresInMs,
  });
}

/** Menghapus cookie sesi admin (atribut harus sama dengan saat dipasang). */
export function clearAuthCookie(res, config) {
  res.clearCookie(config.cookieName, baseCookieOptions(config));
}

/**
 * Membuat JWT dengan payload minimal: `sub` (id admin) dan `role`.
 * Masa berlaku, issuer, audience, dan algoritma diambil dari konfigurasi.
 */
export function signAuthToken(user, config) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
    algorithm: config.jwtAlgorithm,
    expiresIn: config.jwtExpiresIn,
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  });
}

/**
 * Middleware autentikasi: membaca JWT dari cookie HttpOnly, memverifikasi
 * signature & klaimnya dengan JWT_SECRET, lalu memastikan akun masih ada
 * di database dan role-nya belum berubah.
 */
export function createRequireAuth({ repo, config }) {
  return function requireAuth(req, res, next) {
    const token = req.cookies?.[config.cookieName];
    if (!token || typeof token !== 'string') {
      return res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    }

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, {
        algorithms: [config.jwtAlgorithm],
        issuer: config.jwtIssuer,
        audience: config.jwtAudience,
      });
    } catch (error) {
      clearAuthCookie(res, config);
      const expired = error?.name === 'TokenExpiredError';
      return res.status(401).json({
        error: expired
          ? 'Sesi Anda telah berakhir. Silakan masuk kembali.'
          : 'Sesi tidak valid. Silakan masuk kembali.',
      });
    }

    const userId = Number(payload?.sub);
    if (!Number.isInteger(userId) || userId <= 0 || typeof payload?.role !== 'string') {
      clearAuthCookie(res, config);
      return res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    }

    const userRow = repo.findUserById(userId);
    if (!userRow || userRow.role !== payload.role) {
      clearAuthCookie(res, config);
      return res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    }

    // Hanya field aman yang ditempel ke request (password_hash tidak pernah ikut).
    req.user = {
      id: userRow.id,
      username: userRow.username,
      email: userRow.email,
      role: userRow.role,
      createdAt: userRow.created_at,
    };
    return next();
  };
}

/**
 * Middleware otorisasi (RBAC): hanya akun dengan role `admin` yang boleh lewat.
 * Akun terautentikasi dengan role lain mendapat 403 Forbidden.
 */
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Akses ditolak. Fitur ini hanya untuk admin.' });
  }
  return next();
}
