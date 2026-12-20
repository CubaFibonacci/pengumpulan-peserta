import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, isAuthError } from './api';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('apiRequest', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mengirim cookie sesi (credentials include) dan mengurai body JSON', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: [{ id: 'demo-1' }] }));

    const payload = await apiRequest('/api/submissions');

    expect(payload).toEqual({ data: [{ id: 'demo-1' }] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/submissions');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('include');
    expect(init.headers.Accept).toBe('application/json');
    expect(init.body).toBeUndefined();
  });

  it('mengirim body JSON untuk POST/PUT dengan Content-Type yang tepat', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { ok: true } }));

    await apiRequest('/api/penilaian/demo-1', {
      method: 'PUT',
      body: { scores: { liveDemo: 90 }, note: 'Mantap' },
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/penilaian/demo-1');
    expect(init.method).toBe('PUT');
    expect(init.credentials).toBe('include');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ scores: { liveDemo: 90 }, note: 'Mantap' });
  });

  it('mengubah respons error menjadi ApiError dengan status, pesan server, dan fieldErrors', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: 'Penilaian belum valid.', fieldErrors: { uiux: 'Nilai harus di antara 0 dan 100.' } },
        422,
      ),
    );

    const error = await apiRequest('/api/penilaian/demo-1', { method: 'POST', body: {} }).catch(
      (caught) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.message).toBe('Penilaian belum valid.');
    expect(error.fieldErrors).toEqual({ uiux: 'Nilai harus di antara 0 dan 100.' });
  });

  it('memakai pesan bawaan bila respons error bukan JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = await apiRequest('/api/submissions').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toMatch(/kesalahan pada server/i);
  });

  it('membungkus kegagalan jaringan sebagai ApiError berstatus 0', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const error = await apiRequest('/api/auth/me').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toMatch(/tidak dapat terhubung/i);
  });

  it('meneruskan AbortError apa adanya', async () => {
    const abortError = new DOMException('Aborted', 'AbortError');
    fetchMock.mockRejectedValueOnce(abortError);

    await expect(apiRequest('/api/auth/me')).rejects.toBe(abortError);
  });

  it('isAuthError hanya true untuk 401 dan 403', () => {
    expect(isAuthError(new ApiError('x', { status: 401 }))).toBe(true);
    expect(isAuthError(new ApiError('x', { status: 403 }))).toBe(true);
    expect(isAuthError(new ApiError('x', { status: 400 }))).toBe(false);
    expect(isAuthError(new ApiError('x', { status: 0 }))).toBe(false);
    expect(isAuthError(new Error('biasa'))).toBe(false);
  });
});
