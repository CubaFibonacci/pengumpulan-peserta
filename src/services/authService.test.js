import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import { fetchCurrentAdmin, loginAdmin, logoutAdmin } from './authService';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const ADMIN_USER = {
  id: 1,
  username: 'admin',
  email: 'admin@padeco2026.id',
  role: 'admin',
  createdAt: '2026-12-20T00:00:00.000Z',
};

describe('authService', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loginAdmin mengirim kredensial lalu memverifikasi sesi lewat GET /api/auth/me', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ user: ADMIN_USER }))
      .mockResolvedValueOnce(jsonResponse({ user: ADMIN_USER }));

    const user = await loginAdmin({ username: 'admin', password: 'rahasia' });

    expect(user).toEqual(ADMIN_USER);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [loginUrl, loginInit] = fetchMock.mock.calls[0];
    expect(loginUrl).toBe('/api/auth/login');
    expect(loginInit.method).toBe('POST');
    expect(loginInit.credentials).toBe('include');
    expect(JSON.parse(loginInit.body)).toEqual({ username: 'admin', password: 'rahasia' });

    const [meUrl, meInit] = fetchMock.mock.calls[1];
    expect(meUrl).toBe('/api/auth/me');
    expect(meInit.credentials).toBe('include');
  });

  it('loginAdmin meneruskan error generik 401 tanpa memanggil /api/auth/me', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Username atau password salah.' }, 401));

    const error = await loginAdmin({ username: 'admin', password: 'salah' }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(error.message).toBe('Username atau password salah.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('loginAdmin membersihkan sesi bila /api/auth/me menolak dengan 403 (bukan admin)', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ user: { ...ADMIN_USER, role: 'juri' } }))
      .mockResolvedValueOnce(
        jsonResponse({ error: 'Akses ditolak. Fitur ini hanya untuk admin.' }, 403),
      )
      .mockResolvedValueOnce(jsonResponse({ message: 'Berhasil keluar.' }));

    const error = await loginAdmin({ username: 'juri', password: 'rahasia' }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][0]).toBe('/api/auth/logout');
    expect(fetchMock.mock.calls[2][1].method).toBe('POST');
  });

  it('loginAdmin memetakan 429 (rate limit) ke pesan dari server', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: 'Terlalu banyak percobaan login yang gagal. Coba lagi dalam 15 menit atau hubungi administrator.' },
        429,
      ),
    );

    const error = await loginAdmin({ username: 'admin', password: 'salah' }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(429);
    expect(error.message).toMatch(/terlalu banyak percobaan/i);
  });

  it('fetchCurrentAdmin mengembalikan user dari /api/auth/me atau melempar ApiError 401', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ user: ADMIN_USER }));
    await expect(fetchCurrentAdmin()).resolves.toEqual(ADMIN_USER);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' }, 401),
    );
    const error = await fetchCurrentAdmin().catch((caught) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
  });

  it('logoutAdmin memanggil POST /api/auth/logout dengan cookie sesi', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'Berhasil keluar.' }));

    await logoutAdmin();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/logout');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
  });
});
