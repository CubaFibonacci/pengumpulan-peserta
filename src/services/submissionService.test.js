import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import {
  CLEAR_PARTICIPANTS_CONFIRMATION,
  DisqualificationValidationError,
  ScoreValidationError,
  SubmissionValidationError,
  addAdminSubmission,
  clearUserSubmissions,
  createSubmission,
  deleteSubmission,
  disqualifySubmission,
  fetchAdminLeaderboard,
  fetchGallerySettings,
  fetchLeaderboardSettings,
  fetchPublicGallery,
  fetchPublicLeaderboard,
  fetchPublicScore,
  fetchServerStatus,
  listAdminScoreRecords,
  listAdminSubmissions,
  listScoreRecords,
  listSubmissions,
  reinstateSubmission,
  saveScoreRecord,
  sortByNewest,
  updateGalleryPublished,
  updateLeaderboardPublished,
  updateSubmission,
} from './submissionService';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const PARTICIPANT_PAYLOAD = {
  members: ['Tim Uji Coba', 'Raka Pratama'],
  institution: 'SMAN 1 Cilegon',
  youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
  githubUrl: 'https://github.com/tim-uji-coba/padeco',
  deploymentUrl: 'https://tim-uji-coba.vercel.app',
};

const SCORE_PAYLOAD = {
  session: 2,
  scores: { liveDemo: 90, technical: 86, functionality: 88, presentation: 85, uiux: 87 },
  note: 'Penampilan kuat.',
};

const SAVED_SCORE = {
  submissionId: 'sub-1',
  session1: null,
  session2: {
    scores: SCORE_PAYLOAD.scores,
    note: SCORE_PAYLOAD.note,
    updatedAt: '2026-12-20T10:00:00.000Z',
  },
  updatedAt: '2026-12-20T10:00:00.000Z',
};

describe('submissionService — API client', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function lastCall() {
    const [url, init] = fetchMock.mock.calls.at(-1);
    return { url, init };
  }

  it('listSubmissions & listScoreRecords membaca endpoint publik dengan cookie sesi', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ data: [{ id: 'sub-1' }] }))
      .mockResolvedValueOnce(jsonResponse({ data: [{ submissionId: 'sub-1' }] }));

    await expect(listSubmissions()).resolves.toEqual([{ id: 'sub-1' }]);
    expect(lastCall()).toMatchObject({ url: '/api/submissions', init: { credentials: 'include' } });

    await expect(listScoreRecords()).resolves.toEqual([{ submissionId: 'sub-1' }]);
    expect(lastCall()).toMatchObject({ url: '/api/scores', init: { credentials: 'include' } });
  });

  it('fetchServerStatus membaca GET /api/status dan mengembalikan objek data', async () => {
    const statusPayload = {
      isClosed: true,
      deadline: '2026-12-23T23:59:59+07:00',
      deadlineLabel: '23 Desember 2026 pukul 23:59 WIB',
      serverTime: '2026-12-24T00:00:01.000Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: statusPayload }));

    await expect(fetchServerStatus()).resolves.toEqual(statusPayload);
    expect(lastCall()).toMatchObject({
      url: '/api/status',
      init: { method: 'GET', credentials: 'include' },
    });
  });

  it('fetchPublicGallery membaca status galeri dan tidak menampilkan daftar saat disembunyikan', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: [], galleryPublished: false, count: 7 }),
    );
    await expect(fetchPublicGallery()).resolves.toEqual({
      submissions: [],
      galleryPublished: false,
      count: 7,
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: [{ id: 'sub-1' }], galleryPublished: true, count: 1 }),
    );
    await expect(fetchPublicGallery()).resolves.toEqual({
      submissions: [{ id: 'sub-1' }],
      galleryPublished: true,
      count: 1,
    });
    expect(lastCall()).toMatchObject({ url: '/api/submissions', init: { method: 'GET' } });
  });

  it('createSubmission mengirim POST /api/submissions dan mengembalikan karya tersimpan', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { id: 'sub-1', ...PARTICIPANT_PAYLOAD } }, 201));

    const created = await createSubmission(PARTICIPANT_PAYLOAD);

    expect(created.id).toBe('sub-1');
    const { url, init } = lastCall();
    expect(url).toBe('/api/submissions');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(JSON.parse(init.body)).toEqual(PARTICIPANT_PAYLOAD);
  });

  it('createSubmission mengirim tautan repo & deployment pada body POST', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { id: 'sub-1', ...PARTICIPANT_PAYLOAD } }, 201));

    const created = await createSubmission(PARTICIPANT_PAYLOAD);

    expect(created.id).toBe('sub-1');
    expect(created.githubUrl).toBe('https://github.com/tim-uji-coba/padeco');
    expect(created.deploymentUrl).toBe('https://tim-uji-coba.vercel.app');
    const { init } = lastCall();
    expect(JSON.parse(init.body)).toMatchObject({
      githubUrl: 'https://github.com/tim-uji-coba/padeco',
      deploymentUrl: 'https://tim-uji-coba.vercel.app',
    });
  });

  it('createSubmission memetakan 422 menjadi SubmissionValidationError dengan fieldErrors', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: 'Data karya belum valid.',
          fieldErrors: { youtubeUrl: 'Link YouTube belum lengkap atau tidak dikenali.' },
        },
        422,
      ),
    );

    const error = await createSubmission({ ...PARTICIPANT_PAYLOAD, youtubeUrl: 'x' }).catch(
      (caught) => caught,
    );

    expect(error).toBeInstanceOf(SubmissionValidationError);
    expect(error.fieldErrors).toEqual({
      youtubeUrl: 'Link YouTube belum lengkap atau tidak dikenali.',
    });
    expect(error.message).toBe('Data karya belum valid.');
  });

  it('createSubmission tidak mengubah 401/403 menjadi error validasi', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Origin tidak diizinkan.' }, 403));

    const error = await createSubmission(PARTICIPANT_PAYLOAD).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(SubmissionValidationError);
    expect(error.status).toBe(403);
  });

  it('saveScoreRecord memakai POST untuk penilaian baru dan PUT untuk perubahan', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ data: SAVED_SCORE }));

    const created = await saveScoreRecord('sub-1', SCORE_PAYLOAD);
    expect(created).toEqual(SAVED_SCORE);
    expect(lastCall()).toMatchObject({
      url: '/api/penilaian/sub-1',
      init: { method: 'POST', credentials: 'include' },
    });
    expect(JSON.parse(lastCall().init.body)).toEqual(SCORE_PAYLOAD);

    await saveScoreRecord('sub-1', SCORE_PAYLOAD, { isUpdate: true });
    expect(lastCall()).toMatchObject({
      url: '/api/penilaian/sub-1',
      init: { method: 'PUT', credentials: 'include' },
    });

    const session1Payload = {
      session: 1,
      scores: { liveDemo: 80, functionality: 75, uiux: 90 },
      note: 'Kurasi.',
    };
    await saveScoreRecord('sub-1', session1Payload);
    expect(JSON.parse(lastCall().init.body)).toEqual(session1Payload);
  });

  it('saveScoreRecord memetakan 422 menjadi ScoreValidationError dan meng-encode ID', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: 'Penilaian belum valid.', fieldErrors: { uiux: 'Nilai harus di antara 0 dan 100.' } },
        422,
      ),
    );

    const error = await saveScoreRecord('sub 1/aneh', SCORE_PAYLOAD).catch((caught) => caught);

    expect(error).toBeInstanceOf(ScoreValidationError);
    expect(error.fieldErrors).toEqual({ uiux: 'Nilai harus di antara 0 dan 100.' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/penilaian/sub%201%2Faneh');
  });

  it('saveScoreRecord meneruskan 404/401 sebagai ApiError biasa', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Karya tidak ditemukan.' }, 404));
    const notFound = await saveScoreRecord('hilang', SCORE_PAYLOAD).catch((caught) => caught);
    expect(notFound).toBeInstanceOf(ApiError);
    expect(notFound).not.toBeInstanceOf(ScoreValidationError);
    expect(notFound.status).toBe(404);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' }, 401),
    );
    const unauthorized = await saveScoreRecord('sub-1', SCORE_PAYLOAD, { isUpdate: true }).catch(
      (caught) => caught,
    );
    expect(unauthorized).toBeInstanceOf(ApiError);
    expect(unauthorized.status).toBe(401);
  });

  it('fungsi admin memanggil endpoint /api/admin yang sesuai', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ data: { ok: true } }));

    await listAdminSubmissions();
    expect(lastCall()).toMatchObject({ url: '/api/admin/submissions', init: { method: 'GET' } });

    await listAdminScoreRecords();
    expect(lastCall()).toMatchObject({ url: '/api/admin/scores', init: { method: 'GET' } });

    await addAdminSubmission(PARTICIPANT_PAYLOAD);
    expect(lastCall()).toMatchObject({ url: '/api/admin/submissions', init: { method: 'POST' } });

    await updateSubmission('sub-1', PARTICIPANT_PAYLOAD);
    expect(lastCall()).toMatchObject({ url: '/api/admin/submissions/sub-1', init: { method: 'PUT' } });

    await deleteSubmission('sub-1');
    expect(lastCall()).toMatchObject({
      url: '/api/admin/submissions/sub-1',
      init: { method: 'DELETE' },
    });

    await clearUserSubmissions();
    expect(lastCall()).toMatchObject({
      url: '/api/admin/participants',
      init: { method: 'DELETE' },
    });
    expect(CLEAR_PARTICIPANTS_CONFIRMATION).toBe('HAPUS SEMUA KARYA');
    expect(JSON.parse(lastCall().init.body)).toEqual({ confirm: 'HAPUS SEMUA KARYA' });

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { galleryPublished: true } }));
    await expect(fetchGallerySettings()).resolves.toEqual({ galleryPublished: true });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/settings/gallery',
      init: { method: 'GET' },
    });

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { galleryPublished: false } }));
    await expect(updateGalleryPublished(false)).resolves.toEqual({ galleryPublished: false });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/settings/gallery',
      init: { method: 'PATCH' },
    });
    expect(JSON.parse(lastCall().init.body)).toEqual({ enabled: false });

    await fetchPublicScore('sub-1');
    expect(lastCall()).toMatchObject({
      url: '/api/submissions/sub-1/penilaian',
      init: { method: 'GET' },
    });

    // Semua request admin tetap membawa cookie sesi.
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.credentials).toBe('include');
    }
  });

  it('addAdminSubmission & updateSubmission memetakan error validasi 422', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: 'Data karya belum valid.', fieldErrors: { institution: 'Wajib diisi.' } },
        422,
      ),
    );
    const addError = await addAdminSubmission(PARTICIPANT_PAYLOAD).catch((caught) => caught);
    expect(addError).toBeInstanceOf(SubmissionValidationError);
    expect(addError.fieldErrors).toEqual({ institution: 'Wajib diisi.' });

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: 'Data karya belum valid.', fieldErrors: { members: 'Nama wajib diisi.' } },
        422,
      ),
    );
    const editError = await updateSubmission('sub-1', PARTICIPANT_PAYLOAD).catch(
      (caught) => caught,
    );
    expect(editError).toBeInstanceOf(SubmissionValidationError);
    expect(editError.fieldErrors).toEqual({ members: 'Nama wajib diisi.' });
  });

  it('disqualifySubmission & reinstateSubmission memakai PATCH sesuai endpoint admin', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: { id: 'sub-1', isDisqualified: true, disqualifiedReason: 'Pelanggaran aturan.' },
      }),
    );
    const disqualified = await disqualifySubmission('sub-1', 'Pelanggaran aturan.');
    expect(disqualified).toMatchObject({ id: 'sub-1', isDisqualified: true });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/submissions/sub-1/disqualify',
      init: { method: 'PATCH', credentials: 'include' },
    });
    expect(JSON.parse(lastCall().init.body)).toEqual({ reason: 'Pelanggaran aturan.' });

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { id: 'sub-1', isDisqualified: false } }));
    await expect(reinstateSubmission('sub-1')).resolves.toMatchObject({ isDisqualified: false });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/submissions/sub-1/reinstate',
      init: { method: 'PATCH', credentials: 'include' },
    });
  });

  it('disqualifySubmission memetakan 422 menjadi DisqualificationValidationError', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: 'Alasan diskualifikasi belum valid.',
          fieldErrors: { reason: 'Alasan diskualifikasi minimal 10 karakter.' },
        },
        422,
      ),
    );
    const error = await disqualifySubmission('sub-1', 'singkat').catch((caught) => caught);
    expect(error).toBeInstanceOf(DisqualificationValidationError);
    expect(error.fieldErrors).toEqual({ reason: 'Alasan diskualifikasi minimal 10 karakter.' });
  });

  it('sortByNewest mengurutkan tanpa mengubah array asli', () => {
    const input = [
      { id: 'lama', createdAt: '2026-12-18T00:00:00.000Z' },
      { id: 'baru', createdAt: '2026-12-20T00:00:00.000Z' },
    ];
    const sorted = sortByNewest(input);
    expect(sorted.map((item) => item.id)).toEqual(['baru', 'lama']);
    expect(input.map((item) => item.id)).toEqual(['lama', 'baru']);
  });

  it('fungsi leaderboard memanggil endpoint yang sesuai dengan cookie sesi', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: { mode: 'final', entries: [{ submissionId: 'sub-1' }], summary: { total: 1 } },
        leaderboardPublished: true,
      }),
    );
    const leaderboard = await fetchAdminLeaderboard({ mode: 'final' });
    expect(leaderboard.leaderboardPublished).toBe(true);
    expect(leaderboard.leaderboard).toMatchObject({ mode: 'final' });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/leaderboard?mode=final',
      init: { method: 'GET', credentials: 'include' },
    });

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { mode: 'session1', entries: [] } }));
    await fetchAdminLeaderboard({ mode: 'session1' });
    expect(lastCall().url).toBe('/api/admin/leaderboard?mode=session1');

    // Mode tidak dikenal dipetakan ke peringkat final.
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { mode: 'final', entries: [] } }));
    await fetchAdminLeaderboard({ mode: 'aneh' });
    expect(lastCall().url).toBe('/api/admin/leaderboard?mode=final');

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { leaderboardPublished: true } }));
    await expect(fetchLeaderboardSettings()).resolves.toEqual({ leaderboardPublished: true });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/settings/leaderboard',
      init: { method: 'GET' },
    });

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { leaderboardPublished: false } }));
    await expect(updateLeaderboardPublished(false)).resolves.toEqual({ leaderboardPublished: false });
    expect(lastCall()).toMatchObject({
      url: '/api/admin/settings/leaderboard',
      init: { method: 'PATCH' },
    });
    expect(JSON.parse(lastCall().init.body)).toEqual({ enabled: false });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: [{ submissionId: 'sub-1', rank: 1 }],
        disqualified: [{ submissionId: 'sub-dis', rank: null, status: 'disqualified' }],
        leaderboardPublished: true,
      }),
    );
    await expect(fetchPublicLeaderboard()).resolves.toEqual({
      entries: [{ submissionId: 'sub-1', rank: 1 }],
      disqualified: [{ submissionId: 'sub-dis', rank: null, status: 'disqualified' }],
      leaderboardPublished: true,
    });
    expect(lastCall()).toMatchObject({ url: '/api/leaderboard', init: { method: 'GET' } });
  });
});
