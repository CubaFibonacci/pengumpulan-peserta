import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  VALID_SCORE_PAYLOAD,
  VALID_SUBMISSION_PAYLOAD,
  createTestContext,
  loginAdmin,
} from './helpers.js';

const PUBLIC_SUBMISSION_KEYS = ['createdAt', 'id', 'institution', 'isDemo', 'members', 'youtubeId', 'youtubeUrl'];
const PUBLIC_SCORE_KEYS = ['note', 'scores', 'submissionId', 'updatedAt'];

describe('endpoint publik (tanpa login)', () => {
  it('GET /api/submissions hanya mengembalikan kolom aman untuk publik', async () => {
    const { app } = await createTestContext();
    const res = await request(app).get('/api/submissions');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(6);

    for (const item of res.body.data) {
      expect(Object.keys(item).sort()).toEqual(PUBLIC_SUBMISSION_KEYS);
      expect(item.isHidden).toBeUndefined();
      expect(item.updatedAt).toBeUndefined();
    }

    // Terbaru lebih dulu.
    const times = res.body.data.map((item) => new Date(item.createdAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(res.body.data[0]).toMatchObject({ id: 'demo-1', isDemo: true, members: expect.any(Array) });
  });

  it('GET /api/scores & GET /api/submissions/:id/penilaian dapat diakses publik dengan data aman', async () => {
    const { app } = await createTestContext();

    const scores = await request(app).get('/api/scores');
    expect(scores.status).toBe(200);
    expect(scores.body.data).toHaveLength(4);
    for (const record of scores.body.data) {
      expect(Object.keys(record).sort()).toEqual(PUBLIC_SCORE_KEYS);
      expect(record.isDefault).toBeUndefined();
      expect(record.scoredBy).toBeUndefined();
    }

    const detail = await request(app).get('/api/submissions/demo-1/penilaian');
    expect(detail.status).toBe(200);
    expect(detail.body.data.submissionId).toBe('demo-1');
    expect(detail.body.data.scores).toEqual({
      liveDemo: 92,
      technical: 88,
      functionality: 90,
      presentation: 87,
      uiux: 89,
    });

    const unscored = await request(app).get('/api/submissions/demo-5/penilaian');
    expect(unscored.status).toBe(200);
    expect(unscored.body.data).toBeNull();

    const notFound = await request(app).get('/api/submissions/tidak-ada/penilaian');
    expect(notFound.status).toBe(404);
  });

  it('POST /api/submissions memvalidasi format YouTube, members, institution, dan membersihkan XSS', async () => {
    const { app } = await createTestContext();

    const valid = await request(app).post('/api/submissions').send({
      members: ['<b>Tim</b> Aman', 'Raka <script>alert(1)</script>'],
      institution: 'SMAN 1 <img src=x onerror=alert(1)>Cilegon',
      youtubeUrl: 'https://youtu.be/WhWc3b3KhnY',
    });
    expect(valid.status).toBe(201);
    expect(valid.body.data).toMatchObject({
      members: ['Tim Aman', 'Raka alert(1)'],
      institution: 'SMAN 1 Cilegon',
      youtubeId: 'WhWc3b3KhnY',
      youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
      isDemo: false,
    });
    expect(JSON.stringify(valid.body.data)).not.toMatch(/[<>]/);
    expect(Object.keys(valid.body.data).sort()).toEqual(PUBLIC_SUBMISSION_KEYS);

    const list = await request(app).get('/api/submissions');
    expect(list.body.data.some((item) => item.id === valid.body.data.id)).toBe(true);

    const badUrl = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, youtubeUrl: 'javascript:alert(1)' });
    expect(badUrl.status).toBe(422);
    expect(badUrl.body.fieldErrors.youtubeUrl).toBeTruthy();

    const badHost = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, youtubeUrl: 'https://evil.example/watch?v=WhWc3b3KhnY' });
    expect(badHost.status).toBe(422);
    expect(badHost.body.fieldErrors.youtubeUrl).toBeTruthy();

    const badPlaylist = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, youtubeUrl: 'https://www.youtube.com/playlist?list=PL123' });
    expect(badPlaylist.status).toBe(422);

    const empty = await request(app).post('/api/submissions').send({});
    expect(empty.status).toBe(422);
    expect(empty.body.fieldErrors).toMatchObject({
      members: expect.any(String),
      institution: expect.any(String),
      youtubeUrl: expect.any(String),
    });

    const tooLong = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, institution: 'A'.repeat(101) });
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.fieldErrors.institution).toMatch(/maksimal 100/);

    const onlyMarkup = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, institution: '<b></b>' });
    expect(onlyMarkup.status).toBe(422);

    // Karya contoh yang disembunyikan tidak boleh terlihat lewat endpoint publik.
    const { cookie } = await loginAdmin(app);
    const hide = await request(app).post('/api/admin/submissions/demo-1/hide').set('Cookie', cookie);
    expect(hide.status).toBe(200);

    const detail = await request(app).get('/api/submissions/demo-1');
    expect(detail.status).toBe(404);
    const scoreDetail = await request(app).get('/api/submissions/demo-1/penilaian');
    expect(scoreDetail.status).toBe(404);
    const publicList = await request(app).get('/api/submissions');
    expect(publicList.body.data.some((item) => item.id === 'demo-1')).toBe(false);
    const publicScores = await request(app).get('/api/scores');
    expect(publicScores.body.data.some((record) => record.submissionId === 'demo-1')).toBe(false);
  });
});

describe('penilaian 5 kriteria: POST/PUT /api/penilaian/:submissionId', () => {
  it('admin dapat menyimpan (POST) dan mengubah (PUT) penilaian; publik langsung melihat detailnya', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const created = await request(app)
      .post('/api/penilaian/demo-5')
      .set('Cookie', cookie)
      .send(VALID_SCORE_PAYLOAD);
    expect(created.status).toBe(200);
    expect(created.body.data).toMatchObject({
      submissionId: 'demo-5',
      scores: VALID_SCORE_PAYLOAD.scores,
      note: VALID_SCORE_PAYLOAD.note,
      isDefault: false,
    });
    expect(Number.isNaN(new Date(created.body.data.updatedAt).getTime())).toBe(false);

    const scoredBy = db.prepare('SELECT scored_by FROM scores WHERE submission_id = ?').get('demo-5');
    expect(scoredBy.scored_by).toBe(1);

    const updated = await request(app)
      .put('/api/penilaian/demo-5')
      .set('Cookie', cookie)
      .send({ scores: { ...VALID_SCORE_PAYLOAD.scores, uiux: 99 }, note: 'Diperbarui.' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.scores.uiux).toBe(99);
    expect(updated.body.data.note).toBe('Diperbarui.');

    // Publik dapat membaca skor terbaru tanpa login.
    const publicScore = await request(app).get('/api/submissions/demo-5/penilaian');
    expect(publicScore.status).toBe(200);
    expect(publicScore.body.data.scores.uiux).toBe(99);

    // Tidak membuat duplikat baris skor.
    const count = db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get('demo-5').total;
    expect(count).toBe(1);
  });

  it('memvalidasi ketat seluruh payload penilaian di backend', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const cases = [
      [{ scores: { liveDemo: 80 }, note: '' }, ['technical', 'functionality', 'presentation', 'uiux']],
      [{ scores: { ...VALID_SCORE_PAYLOAD.scores, uiux: 120 }, note: '' }, ['uiux']],
      [{ scores: { ...VALID_SCORE_PAYLOAD.scores, liveDemo: -1 }, note: '' }, ['liveDemo']],
      [{ scores: { ...VALID_SCORE_PAYLOAD.scores, technical: 80.5 }, note: '' }, ['technical']],
      [{ scores: { ...VALID_SCORE_PAYLOAD.scores, presentation: '80' }, note: '' }, ['presentation']],
      [{ scores: { ...VALID_SCORE_PAYLOAD.scores, functionality: null }, note: '' }, ['functionality']],
      [{ scores: [], note: '' }, ['liveDemo', 'technical', 'functionality', 'presentation', 'uiux']],
      [{ note: '' }, ['liveDemo', 'technical', 'functionality', 'presentation', 'uiux']],
      [{ ...VALID_SCORE_PAYLOAD, note: 'x'.repeat(501) }, ['note']],
      [{ ...VALID_SCORE_PAYLOAD, note: { html: '<b>x</b>' } }, ['note']],
    ];

    for (const [body, expectedKeys] of cases) {
      const res = await request(app).put('/api/penilaian/demo-5').set('Cookie', cookie).send(body);
      expect(res.status, JSON.stringify(body)).toBe(422);
      expect(res.body.error).toBeTruthy();
      for (const key of expectedKeys) {
        expect(res.body.fieldErrors[key], `${JSON.stringify(body)} → ${key}`).toBeTruthy();
      }
    }

    // Tidak ada penilaian yang tersimpan dari payload invalid.
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get('demo-5').total).toBe(0);

    const missingSubmission = await request(app)
      .post('/api/penilaian/tidak-ada')
      .set('Cookie', cookie)
      .send(VALID_SCORE_PAYLOAD);
    expect(missingSubmission.status).toBe(404);

    const badId = await request(app)
      .post('/api/penilaian/..%2Fadmin')
      .set('Cookie', cookie)
      .send(VALID_SCORE_PAYLOAD);
    expect([400, 404]).toContain(badId.status);
  });

  it('membersihkan catatan juri dari HTML/script (XSS) dan karakter kontrol', async () => {
    const { app, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const payload = {
      scores: VALID_SCORE_PAYLOAD.scores,
      note: '  <script>alert("xss")</script>Kerja <b>bagus</b>!\n\n\n<i>Pertahankan</i> <img src=x onerror=alert(1)>\u0000  ',
    };
    const res = await request(app).put('/api/penilaian/demo-5').set('Cookie', cookie).send(payload);
    expect(res.status).toBe(200);
    expect(res.body.data.note).not.toMatch(/[<>]/);
    expect(res.body.data.note).not.toContain('script');
    expect(res.body.data.note).not.toContain('\u0000');
    expect(res.body.data.note).toContain('Kerja bagus');
    expect(res.body.data.note).toContain('Pertahankan');

    // Tersimpan bersih di database juga.
    const stored = repo.getPublicScore('demo-5');
    expect(stored.note).toBe(res.body.data.note);
    expect(stored.note).not.toMatch(/[<>]/);

    const encodedPayload = `<img src=x onerror="alert(1)">Halo & selamat <script>alert(2)</script>`;
    const res2 = await request(app)
      .put('/api/penilaian/demo-5')
      .set('Cookie', cookie)
      .send({ ...VALID_SCORE_PAYLOAD, note: encodedPayload });
    expect(res2.status).toBe(200);
    expect(res2.body.data.note).toContain('Halo');
    expect(res2.body.data.note).not.toMatch(/[<>]/);
  });
});

describe('operasi admin: karya, demo, reset', () => {
  it('admin dapat menambah, mengedit, menghapus karya peserta; penilaian ikut terhapus', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const created = await request(app)
      .post('/api/admin/submissions')
      .set('Cookie', cookie)
      .send(VALID_SUBMISSION_PAYLOAD);
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    expect(id).toMatch(/^sub-/);
    expect(created.body.data).toMatchObject({ isDemo: false, isHidden: false });

    const updated = await request(app)
      .put(`/api/admin/submissions/${id}`)
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, institution: 'SMK Negeri 1 Cilegon' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.institution).toBe('SMK Negeri 1 Cilegon');
    expect(updated.body.data.createdAt).toBe(created.body.data.createdAt);
    expect(updated.body.data.updatedAt).toBeTruthy();

    const scored = await request(app).post(`/api/penilaian/${id}`).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    expect(scored.status).toBe(200);

    const removed = await request(app).delete(`/api/admin/submissions/${id}`).set('Cookie', cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ id, deleted: true });
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get(id).total).toBe(0);

    const missing = await request(app).delete(`/api/admin/submissions/${id}`).set('Cookie', cookie);
    expect(missing.status).toBe(404);

    const invalidCreate = await request(app)
      .post('/api/admin/submissions')
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, youtubeUrl: 'https://vimeo.com/123' });
    expect(invalidCreate.status).toBe(422);
    expect(invalidCreate.body.fieldErrors.youtubeUrl).toBeTruthy();
  });

  it('karya contoh tidak dapat diedit/dihapus permanen, tetapi dapat disembunyikan & ditampilkan kembali', async () => {
    const { app, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const edit = await request(app).put('/api/admin/submissions/demo-1').set('Cookie', cookie).send(VALID_SUBMISSION_PAYLOAD);
    expect(edit.status).toBe(400);
    const del = await request(app).delete('/api/admin/submissions/demo-1').set('Cookie', cookie);
    expect(del.status).toBe(400);

    const hide = await request(app).post('/api/admin/submissions/demo-2/hide').set('Cookie', cookie);
    expect(hide.status).toBe(200);
    expect(hide.body.data).toEqual({ id: 'demo-2', hidden: true });
    expect(repo.getPublicSubmission('demo-2')).toBeNull();

    const adminList = await request(app).get('/api/admin/submissions').set('Cookie', cookie);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.find((item) => item.id === 'demo-2')).toMatchObject({ isDemo: true, isHidden: true });

    const restore = await request(app).post('/api/admin/submissions/demo-2/restore').set('Cookie', cookie);
    expect(restore.status).toBe(200);
    expect(restore.body.data).toEqual({ id: 'demo-2', hidden: false });
    expect(repo.getPublicSubmission('demo-2')).toBeTruthy();

    await request(app).post('/api/admin/submissions/demo-3/hide').set('Cookie', cookie);
    await request(app).post('/api/admin/submissions/demo-4/hide').set('Cookie', cookie);
    const restoreAll = await request(app).post('/api/admin/demo/restore-all').set('Cookie', cookie);
    expect(restoreAll.status).toBe(200);
    expect(restoreAll.body.data).toEqual({ restored: 2 });
    expect(repo.listPublicSubmissions()).toHaveLength(6);

    const hideParticipant = await request(app).post('/api/admin/submissions/demo-5/restore').set('Cookie', cookie);
    expect(hideParticipant.status).toBe(200);
  });

  it('daftar admin (submissions, scores, users) memuat data internal tanpa hash password', async () => {
    const { app } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const scores = await request(app).get('/api/admin/scores').set('Cookie', cookie);
    expect(scores.status).toBe(200);
    expect(scores.body.data).toHaveLength(4);
    expect(scores.body.data.every((record) => record.isDefault === true)).toBe(true);

    await request(app).post('/api/penilaian/demo-1').set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    const after = await request(app).get('/api/admin/scores').set('Cookie', cookie);
    const demo1 = after.body.data.find((record) => record.submissionId === 'demo-1');
    expect(demo1.isDefault).toBe(false);
    expect(demo1.scores.liveDemo).toBe(90);

    const users = await request(app).get('/api/admin/users').set('Cookie', cookie);
    expect(users.status).toBe(200);
    expect(users.body.data).toHaveLength(1);
    expect(users.body.data[0].password_hash).toBeUndefined();
    expect(JSON.stringify(users.body)).not.toContain('$2b$');
  });

  it('hapus semua karya peserta mempertahankan karya contoh, lalu reset memulihkan semuanya', async () => {
    const { app, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const p1 = await request(app).post('/api/admin/submissions').set('Cookie', cookie).send(VALID_SUBMISSION_PAYLOAD);
    const p2 = await request(app).post('/api/admin/submissions').set('Cookie', cookie).send({
      ...VALID_SUBMISSION_PAYLOAD,
      members: ['Tim Kedua'],
    });
    await request(app).post(`/api/penilaian/${p1.body.data.id}`).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    await request(app).post(`/api/penilaian/${p2.body.data.id}`).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    await request(app).post('/api/penilaian/demo-6').set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    await request(app).post('/api/admin/submissions/demo-1/hide').set('Cookie', cookie);
    await request(app).post('/api/penilaian/demo-2').set('Cookie', cookie).send({
      scores: { liveDemo: 60, technical: 60, functionality: 60, presentation: 60, uiux: 60 },
      note: 'Diubah admin.',
    });

    // 1) Hapus karya peserta saja.
    const cleared = await request(app).delete('/api/admin/participants').set('Cookie', cookie);
    expect(cleared.status).toBe(200);
    expect(cleared.body.data).toEqual({ removed: 2, removedScores: 2 });
    expect(repo.listAdminSubmissions().every((item) => item.isDemo)).toBe(true);
    expect(repo.getPublicScore('demo-6')).toBeTruthy(); // penilaian contoh tetap
    expect(repo.getPublicScore('demo-2').note).toBe('Diubah admin.');
    expect(repo.getPublicSubmission('demo-1')).toBeNull(); // masih tersembunyi

    // 2) Reset seluruh data.
    const reset = await request(app).post('/api/admin/reset').set('Cookie', cookie);
    expect(reset.status).toBe(200);
    // override demo-2 & demo-6 = 2 skor non-default yang dihapus
    expect(reset.body.data).toEqual({ removedSubmissions: 0, restoredDemos: 1, removedScores: 2 });

    expect(repo.listPublicSubmissions()).toHaveLength(6);
    expect(repo.getPublicScore('demo-1')).toMatchObject({
      note: expect.stringContaining('Demo agen AI'),
      scores: { liveDemo: 92, technical: 88, functionality: 90, presentation: 87, uiux: 89 },
    });
    expect(repo.getPublicScore('demo-2').note).toContain('Fitur utama lengkap');
    expect(repo.getPublicScore('demo-6')).toBeNull();
    expect(repo.listAdminScores().every((record) => record.isDefault)).toBe(true);
  });

  it('reset juga menghapus karya peserta yang tersisa dan melaporkan jumlahnya', async () => {
    const { app, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const p1 = await request(app).post('/api/admin/submissions').set('Cookie', cookie).send(VALID_SUBMISSION_PAYLOAD);
    await request(app).post(`/api/penilaian/${p1.body.data.id}`).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    await request(app).post('/api/penilaian/demo-1').set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);

    const reset = await request(app).post('/api/admin/reset').set('Cookie', cookie);
    expect(reset.status).toBe(200);
    expect(reset.body.data).toEqual({ removedSubmissions: 1, restoredDemos: 0, removedScores: 2 });
    expect(repo.listAdminSubmissions()).toHaveLength(6);
    expect(repo.getPublicScore('demo-1').scores.liveDemo).toBe(92);
  });
});
