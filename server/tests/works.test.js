import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  VALID_SCORE_PAYLOAD,
  VALID_SUBMISSION_PAYLOAD,
  createTestContext,
  insertSubmission,
  loginAdmin,
} from './helpers.js';

const PUBLIC_SUBMISSION_KEYS = [
  'createdAt',
  'deploymentUrl',
  'githubUrl',
  'id',
  'institution',
  'isDisqualified',
  'members',
  'youtubeId',
  'youtubeUrl',
].sort();
const ADMIN_SUBMISSION_KEYS = [
  ...PUBLIC_SUBMISSION_KEYS,
  'updatedAt',
  'disqualifiedReason',
  'disqualifiedAt',
  'disqualifiedBy',
].sort();
const PUBLIC_SCORE_KEYS = ['note', 'scores', 'submissionId', 'updatedAt'];
// Detail penilaian publik satu karya menambahkan status 3 kondisi + entri Sesi 1/Sesi 2.
// Ditulis dalam urutan terurut agar cocok dengan `Object.keys(...).sort()` pada assertion.
const PUBLIC_SCORE_DETAIL_KEYS = [
  'note',
  'scores',
  'session1',
  'session2',
  'status',
  'submissionId',
  'updatedAt',
];
const ADMIN_SCORE_KEYS = ['session1', 'session2', 'submissionId', 'updatedAt'];
const SESSION1_PAYLOAD = {
  session: 1,
  scores: { liveDemo: 80, functionality: 75, uiux: 90 },
  note: 'Kurasi awal.',
};

describe('endpoint publik (tanpa login)', () => {
  it('galeri kosong (tanpa data dummy) dan setelah dipublikasikan hanya mengembalikan kolom aman untuk publik', async () => {
    const { app, db, repo } = await createTestContext();

    const empty = await request(app).get('/api/submissions');
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual([]);

    repo.setPublicGalleryEnabled(true);
    insertSubmission(db, { id: 'sub-lama', createdAt: '2026-12-18T10:00:00.000Z' });
    insertSubmission(db, { id: 'sub-baru', createdAt: '2026-12-20T10:00:00.000Z' });

    const res = await request(app).get('/api/submissions');
    expect(res.status).toBe(200);
    expect(res.body.data.map((item) => item.id)).toEqual(['sub-baru', 'sub-lama']);

    for (const item of res.body.data) {
      expect(Object.keys(item).sort()).toEqual(PUBLIC_SUBMISSION_KEYS);
      expect(item.isDemo).toBeUndefined();
      expect(item.isHidden).toBeUndefined();
      expect(item.updatedAt).toBeUndefined();
    }
    expect(res.body.data[0]).toMatchObject({
      id: 'sub-baru',
      members: ['Tim Uji Coba', 'Raka Pratama'],
      githubUrl: 'https://github.com/tim-uji/repo-uji',
      deploymentUrl: 'https://tim-uji.vercel.app',
    });
  });

  it('GET /api/submissions/:id mengembalikan detail publik; karya lama tanpa tautan bernilai null', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    insertSubmission(db, { id: 'sub-lama', githubUrl: null, deploymentUrl: null });

    const detail = await request(app).get('/api/submissions/sub-lama');
    expect(detail.status).toBe(200);
    expect(Object.keys(detail.body.data).sort()).toEqual(PUBLIC_SUBMISSION_KEYS);
    expect(detail.body.data).toMatchObject({ id: 'sub-lama', githubUrl: null, deploymentUrl: null });

    expect((await request(app).get('/api/submissions/tidak-ada')).status).toBe(404);
    expect((await request(app).get('/api/submissions/bad%20id')).status).toBe(404);
  });

  it('GET /api/scores & GET /api/submissions/:id/penilaian dapat diakses publik dengan data aman', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    insertSubmission(db, { id: 'sub-1' });
    insertSubmission(db, { id: 'sub-2' });
    repo.upsertScore('sub-1', VALID_SCORE_PAYLOAD, 1);

    const scores = await request(app).get('/api/scores');
    expect(scores.status).toBe(200);
    expect(scores.body.data).toHaveLength(1);
    for (const record of scores.body.data) {
      expect(Object.keys(record).sort()).toEqual(PUBLIC_SCORE_KEYS);
      expect(record.isDefault).toBeUndefined();
      expect(record.scoredBy).toBeUndefined();
    }

    const detail = await request(app).get('/api/submissions/sub-1/penilaian');
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      submissionId: 'sub-1',
      scores: VALID_SCORE_PAYLOAD.scores,
      note: VALID_SCORE_PAYLOAD.note,
    });

    const unscored = await request(app).get('/api/submissions/sub-2/penilaian');
    expect(unscored.status).toBe(200);
    expect(unscored.body.data).toBeNull();

    const notFound = await request(app).get('/api/submissions/tidak-ada/penilaian');
    expect(notFound.status).toBe(404);
  });

  it('POST /api/submissions memvalidasi format YouTube, tautan, teks, dan membersihkan XSS', async () => {
    const { app, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);

    const valid = await request(app).post('/api/submissions').send({
      members: ['<b>Tim</b> Aman', 'Raka <script>alert(1)</script>'],
      institution: 'SMAN 1 <img src=x onerror=alert(1)>Cilegon',
      youtubeUrl: 'https://youtu.be/WhWc3b3KhnY',
      githubUrl: '  https://www.github.com/Tim-Aman/Aplikasi-Aman.git  ',
      deploymentUrl: 'https://tim-aman.vercel.app/',
    });
    expect(valid.status).toBe(201);
    expect(valid.body.data).toMatchObject({
      members: ['Tim Aman', 'Raka alert(1)'],
      institution: 'SMAN 1 Cilegon',
      youtubeId: 'WhWc3b3KhnY',
      youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
      githubUrl: 'https://github.com/Tim-Aman/Aplikasi-Aman',
      deploymentUrl: 'https://tim-aman.vercel.app',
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
      githubUrl: expect.any(String),
      deploymentUrl: expect.any(String),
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
  });

  it('POST /api/submissions menolak Link Repository GitHub & Link Deployment yang tidak valid', async () => {
    const { app } = await createTestContext();

    const invalidGithub = [
      'https://gitlab.com/tim-uji/repo-uji',
      'https://github.com/tim-uji',
      'https://github.com/-tim/repo',
      'github.com/tim-uji/repo-uji',
      'javascript:alert(1)',
      'https://github.com/tim uji/repo',
    ];
    for (const githubUrl of invalidGithub) {
      const res = await request(app)
        .post('/api/submissions')
        .send({ ...VALID_SUBMISSION_PAYLOAD, githubUrl });
      expect(res.status, githubUrl).toBe(422);
      expect(res.body.fieldErrors.githubUrl, githubUrl).toBeTruthy();
      expect(res.body.fieldErrors.deploymentUrl, githubUrl).toBeUndefined();
    }

    const invalidDeployment = [
      'ftp://aplikasi.example.com',
      'javascript:alert(1)',
      'http://localhost:5173',
      'https://aplikasi.localhost',
      'https://intranet',
      'aplikasi.vercel.app',
      'https://aplikasi.example.com/a b',
      `https://aplikasi.example.com/${'a'.repeat(500)}`,
    ];
    for (const deploymentUrl of invalidDeployment) {
      const res = await request(app)
        .post('/api/submissions')
        .send({ ...VALID_SUBMISSION_PAYLOAD, deploymentUrl });
      expect(res.status, deploymentUrl).toBe(422);
      expect(res.body.fieldErrors.deploymentUrl, deploymentUrl).toBeTruthy();
      expect(res.body.fieldErrors.githubUrl, deploymentUrl).toBeUndefined();
    }

    const nonString = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, githubUrl: ['https://github.com/a/b'], deploymentUrl: { url: 'x' } });
    expect(nonString.status).toBe(422);
    expect(nonString.body.fieldErrors.githubUrl).toBeTruthy();
    expect(nonString.body.fieldErrors.deploymentUrl).toBeTruthy();

    // Payload invalid tidak boleh menambah karya ke galeri.
    const list = await request(app).get('/api/submissions');
    expect(list.body.data).toEqual([]);
  });

  it('POST /api/submissions menerima alias snake_case, memprioritaskan camelCase, dan menormalkan tautan', async () => {
    const { app } = await createTestContext();

    const snake = await request(app)
      .post('/api/submissions')
      .send({
        members: ['Tim Snake'],
        institution: 'SMAN 1 Cilegon',
        youtubeUrl: 'https://youtu.be/WhWc3b3KhnY',
        github_url: '  https://github.com/Tim-Snake/Repo-Snake/tree/main?tab=readme#atas  ',
        deployment_url: 'https://App.Example.com/Demo/?ref=1#mulai',
      });
    expect(snake.status).toBe(201);
    expect(snake.body.data).toMatchObject({
      githubUrl: 'https://github.com/Tim-Snake/Repo-Snake',
      deploymentUrl: 'https://app.example.com/Demo/?ref=1#mulai',
    });

    // camelCase diprioritaskan saat kedua bentuk dikirim.
    const priority = await request(app)
      .post('/api/submissions')
      .send({
        ...VALID_SUBMISSION_PAYLOAD,
        githubUrl: 'https://github.com/utama/repo',
        github_url: 'bukan-link',
        deployment_url: 'bukan-link',
        deploymentUrl: 'https://utama.example.com',
      });
    expect(priority.status).toBe(201);
    expect(priority.body.data).toMatchObject({
      githubUrl: 'https://github.com/utama/repo',
      deploymentUrl: 'https://utama.example.com',
    });

    const invalidPriority = await request(app)
      .post('/api/submissions')
      .send({
        ...VALID_SUBMISSION_PAYLOAD,
        githubUrl: 'https://gitlab.com/salah/repo',
        github_url: 'https://github.com/benar/repo',
      });
    expect(invalidPriority.status).toBe(422);
    expect(invalidPriority.body.fieldErrors.githubUrl).toBeTruthy();

    // Hanya alias snake_case yang invalid juga dilaporkan dengan key camelCase.
    const badSnake = await request(app)
      .post('/api/submissions')
      .send({ ...VALID_SUBMISSION_PAYLOAD, githubUrl: undefined, github_url: 'https://gitlab.com/x/y' });
    expect(badSnake.status).toBe(422);
    expect(badSnake.body.fieldErrors.githubUrl).toBeTruthy();
  });
});

describe('penilaian 2 sesi (Kurasi & Final): POST/PUT /api/penilaian/:submissionId', () => {
  it('admin dapat menyimpan (POST) dan mengubah (PUT) Sesi 2; publik langsung melihat detailnya', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

    // Payload lama tanpa `session` tetap diterima sebagai Sesi 2 (final).
    const created = await request(app)
      .post('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send(VALID_SCORE_PAYLOAD);
    expect(created.status).toBe(200);
    expect(Object.keys(created.body.data).sort()).toEqual(ADMIN_SCORE_KEYS);
    expect(created.body.data.session1).toBeNull();
    expect(created.body.data.session2).toMatchObject({
      scores: VALID_SCORE_PAYLOAD.scores,
      note: VALID_SCORE_PAYLOAD.note,
    });
    expect(created.body.data.isDefault).toBeUndefined();
    expect(Number.isNaN(new Date(created.body.data.updatedAt).getTime())).toBe(false);
    expect(Number.isNaN(new Date(created.body.data.session2.updatedAt).getTime())).toBe(false);

    const stored = db
      .prepare('SELECT scored_by, technical, presentation FROM session_scores WHERE submission_id = ? AND session = 2')
      .get('sub-1');
    expect(stored.scored_by).toBe(1);
    expect(stored.technical).toBe(86);
    expect(stored.presentation).toBe(85);
    // Tabel arsip `scores` tidak ditulis lagi oleh penilaian baru.
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get('sub-1').total).toBe(0);

    const updated = await request(app)
      .put('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send({ scores: { ...VALID_SCORE_PAYLOAD.scores, uiux: 99 }, note: 'Diperbarui.' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.session2.scores.uiux).toBe(99);
    expect(updated.body.data.session2.note).toBe('Diperbarui.');

    // Publik dapat membaca skor final terbaru tanpa login.
    const publicScore = await request(app).get('/api/submissions/sub-1/penilaian');
    expect(publicScore.status).toBe(200);
    expect(publicScore.body.data.scores.uiux).toBe(99);

    // Tidak membuat duplikat baris skor.
    const count = db
      .prepare('SELECT COUNT(*) AS total FROM session_scores WHERE submission_id = ?')
      .get('sub-1').total;
    expect(count).toBe(1);
  });

  it('menyimpan Sesi 1 (3 kriteria) & Sesi 2 (5 kriteria) secara terpisah tanpa saling menimpa', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

    const s1 = await request(app)
      .post('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send(SESSION1_PAYLOAD);
    expect(s1.status).toBe(200);
    expect(Object.keys(s1.body.data).sort()).toEqual(ADMIN_SCORE_KEYS);
    expect(s1.body.data.session1).toMatchObject({
      scores: SESSION1_PAYLOAD.scores,
      note: SESSION1_PAYLOAD.note,
    });
    expect(Object.keys(s1.body.data.session1.scores).sort()).toEqual([
      'functionality',
      'liveDemo',
      'uiux',
    ]);
    expect(s1.body.data.session2).toBeNull();

    const row1 = db
      .prepare(
        'SELECT * FROM session_scores WHERE submission_id = ? AND session = 1',
      )
      .get('sub-1');
    expect(row1).toMatchObject({
      live_demo: 80,
      functionality: 75,
      uiux: 90,
      technical: null,
      presentation: null,
      scored_by: 1,
    });

    // Sesi 1 saja: detail publik memuat status 'session1' (bukan final) sehingga UI
    // tidak lagi menampilkan "Belum Dinilai" padahal Sesi 1 sudah dinilai.
    const publicBeforeFinal = await request(app).get('/api/submissions/sub-1/penilaian');
    expect(publicBeforeFinal.status).toBe(200);
    expect(publicBeforeFinal.body.data).toMatchObject({
      submissionId: 'sub-1',
      status: 'session1',
      scores: null,
      session1: { scores: SESSION1_PAYLOAD.scores },
    });
    expect(publicBeforeFinal.body.data.session2).toBeNull();
    // Catatan Sesi 1 (kurasi) tidak pernah dikirim ke publik.
    expect(JSON.stringify(publicBeforeFinal.body.data)).not.toContain(SESSION1_PAYLOAD.note);

    const adminAfterS1 = await request(app).get('/api/admin/scores').set('Cookie', cookie);
    expect(adminAfterS1.status).toBe(200);
    expect(adminAfterS1.body.data).toHaveLength(1);
    expect(adminAfterS1.body.data[0]).toMatchObject({
      submissionId: 'sub-1',
      session1: { scores: SESSION1_PAYLOAD.scores, note: SESSION1_PAYLOAD.note },
      session2: null,
    });

    const s2 = await request(app)
      .post('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send({ session: 2, ...VALID_SCORE_PAYLOAD });
    expect(s2.status).toBe(200);
    expect(s2.body.data.session1.scores).toEqual(SESSION1_PAYLOAD.scores);
    expect(s2.body.data.session2.scores).toEqual(VALID_SCORE_PAYLOAD.scores);
    expect(s2.body.data.session2.note).toBe(VALID_SCORE_PAYLOAD.note);
    expect(s2.body.data.updatedAt >= s1.body.data.session1.updatedAt).toBe(true);

    expect(
      db.prepare('SELECT COUNT(*) AS total FROM session_scores WHERE submission_id = ?').get('sub-1').total,
    ).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get('sub-1').total).toBe(0);

    // Mengubah Sesi 1 tidak menimpa Sesi 2.
    const reviseS1 = await request(app)
      .put('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send({ session: 1, scores: { ...SESSION1_PAYLOAD.scores, uiux: 95 }, note: 'Kurasi revisi.' });
    expect(reviseS1.status).toBe(200);
    expect(reviseS1.body.data.session1.scores.uiux).toBe(95);
    expect(reviseS1.body.data.session1.note).toBe('Kurasi revisi.');
    expect(reviseS1.body.data.session2).toMatchObject({
      scores: VALID_SCORE_PAYLOAD.scores,
      note: VALID_SCORE_PAYLOAD.note,
    });

    const publicScore = await request(app).get('/api/submissions/sub-1/penilaian');
    expect(publicScore.body.data).toMatchObject({
      submissionId: 'sub-1',
      status: 'final',
      scores: VALID_SCORE_PAYLOAD.scores,
      note: VALID_SCORE_PAYLOAD.note,
    });
    expect(publicScore.body.data.session2).toMatchObject({ scores: VALID_SCORE_PAYLOAD.scores });
    expect(Object.keys(publicScore.body.data).sort()).toEqual(PUBLIC_SCORE_DETAIL_KEYS);
  });

  it('memvalidasi ketat payload penilaian lama & 2 sesi di backend', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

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
      // Sesi tidak valid
      [{ session: 3, ...VALID_SCORE_PAYLOAD }, ['session']],
      [{ session: '1', ...VALID_SCORE_PAYLOAD }, ['session']],
      [{ session: 0, scores: SESSION1_PAYLOAD.scores, note: '' }, ['session']],
      // Sesi 1 hanya butuh 3 kriteria; yang kurang ditandai
      [{ session: 1, scores: { liveDemo: 80 }, note: '' }, ['functionality', 'uiux']],
      [{ session: 1, scores: { ...SESSION1_PAYLOAD.scores, uiux: 101 }, note: '' }, ['uiux']],
      [{ session: 1, scores: { ...SESSION1_PAYLOAD.scores, functionality: 75.5 }, note: '' }, ['functionality']],
      // Sesi 2 butuh 5 kriteria
      [{ session: 2, scores: { liveDemo: 80 }, note: '' }, ['technical', 'functionality', 'presentation', 'uiux']],
    ];

    for (const [body, expectedKeys] of cases) {
      const res = await request(app).put('/api/penilaian/sub-1').set('Cookie', cookie).send(body);
      expect(res.status, JSON.stringify(body)).toBe(422);
      expect(res.body.error).toBeTruthy();
      for (const key of expectedKeys) {
        expect(res.body.fieldErrors[key], `${JSON.stringify(body)} → ${key}`).toBeTruthy();
      }
    }

    // Sesi 1 tidak meminta technical/presentation.
    const s1Invalid = await request(app)
      .put('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send({ session: 1, scores: { liveDemo: 80 }, note: '' });
    expect(s1Invalid.body.fieldErrors.technical).toBeUndefined();
    expect(s1Invalid.body.fieldErrors.presentation).toBeUndefined();

    // Tidak ada penilaian yang tersimpan dari payload invalid.
    expect(
      db.prepare('SELECT COUNT(*) AS total FROM session_scores WHERE submission_id = ?').get('sub-1').total,
    ).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get('sub-1').total).toBe(0);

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
    const { app, db, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

    const payload = {
      scores: VALID_SCORE_PAYLOAD.scores,
      note: '  <script>alert("xss")</script>Kerja <b>bagus</b>!\n\n\n<i>Pertahankan</i> <img src=x onerror=alert(1)>\u0000  ',
    };
    const res = await request(app).put('/api/penilaian/sub-1').set('Cookie', cookie).send(payload);
    expect(res.status).toBe(200);
    expect(res.body.data.session2.note).not.toMatch(/[<>]/);
    expect(res.body.data.session2.note).not.toContain('script');
    expect(res.body.data.session2.note).not.toContain('\u0000');
    expect(res.body.data.session2.note).toContain('Kerja bagus');
    expect(res.body.data.session2.note).toContain('Pertahankan');

    // Tersimpan bersih di database juga.
    const stored = repo.getPublicScore('sub-1');
    expect(stored.note).toBe(res.body.data.session2.note);
    expect(stored.note).not.toMatch(/[<>]/);

    const encodedPayload = `<img src=x onerror="alert(1)">Halo & selamat <script>alert(2)</script>`;
    const res2 = await request(app)
      .put('/api/penilaian/sub-1')
      .set('Cookie', cookie)
      .send({ ...VALID_SCORE_PAYLOAD, note: encodedPayload });
    expect(res2.status).toBe(200);
    expect(res2.body.data.session2.note).toContain('Halo');
    expect(res2.body.data.session2.note).not.toMatch(/[<>]/);
  });
});

describe('operasi admin: karya, penilaian, operasi massal', () => {
  it('admin dapat menambah, mengedit, menghapus karya beserta tautannya; penilaian ikut terhapus', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    const { cookie } = await loginAdmin(app);

    const created = await request(app)
      .post('/api/admin/submissions')
      .set('Cookie', cookie)
      .send(VALID_SUBMISSION_PAYLOAD);
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    expect(id).toMatch(/^sub-/);
    expect(Object.keys(created.body.data).sort()).toEqual(ADMIN_SUBMISSION_KEYS);
    expect(created.body.data).toMatchObject({
      githubUrl: 'https://github.com/tim-uji/repo-uji',
      deploymentUrl: 'https://tim-uji.vercel.app',
      updatedAt: null,
    });
    expect(created.body.data.isDemo).toBeUndefined();
    expect(created.body.data.isHidden).toBeUndefined();

    // Kirim alias snake_case tanpa githubUrl (karena camelCase selalu diprioritaskan).
    const payloadWithoutGithub = { ...VALID_SUBMISSION_PAYLOAD };
    delete payloadWithoutGithub.githubUrl;
    const updated = await request(app)
      .put(`/api/admin/submissions/${id}`)
      .set('Cookie', cookie)
      .send({
        ...payloadWithoutGithub,
        institution: 'SMK Negeri 1 Cilegon',
        github_url: 'https://github.com/tim-baru/aplikasi-baru.git',
        deploymentUrl: 'https://tim-baru.vercel.app/demo',
      });
    expect(updated.status).toBe(200);
    expect(Object.keys(updated.body.data).sort()).toEqual(ADMIN_SUBMISSION_KEYS);
    expect(updated.body.data).toMatchObject({
      institution: 'SMK Negeri 1 Cilegon',
      githubUrl: 'https://github.com/tim-baru/aplikasi-baru',
      deploymentUrl: 'https://tim-baru.vercel.app/demo',
      createdAt: created.body.data.createdAt,
    });
    expect(updated.body.data.updatedAt).toBeTruthy();

    const invalidUpdate = await request(app)
      .put(`/api/admin/submissions/${id}`)
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, githubUrl: 'https://gitlab.com/tim/repo' });
    expect(invalidUpdate.status).toBe(422);
    expect(invalidUpdate.body.fieldErrors.githubUrl).toBeTruthy();
    expect((await request(app).get(`/api/submissions/${id}`)).body.data.githubUrl).toBe(
      'https://github.com/tim-baru/aplikasi-baru',
    );

    const scored = await request(app).post(`/api/penilaian/${id}`).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    expect(scored.status).toBe(200);

    const adminList = await request(app).get('/api/admin/submissions').set('Cookie', cookie);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.find((item) => item.id === id)).toMatchObject({
      githubUrl: 'https://github.com/tim-baru/aplikasi-baru',
      deploymentUrl: 'https://tim-baru.vercel.app/demo',
    });

    const removed = await request(app).delete(`/api/admin/submissions/${id}`).set('Cookie', cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ id, deleted: true });
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores WHERE submission_id = ?').get(id).total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE submission_id = ?').get(id).total).toBe(0);

    const missing = await request(app).delete(`/api/admin/submissions/${id}`).set('Cookie', cookie);
    expect(missing.status).toBe(404);
    const missingUpdate = await request(app)
      .put(`/api/admin/submissions/${id}`)
      .set('Cookie', cookie)
      .send(VALID_SUBMISSION_PAYLOAD);
    expect(missingUpdate.status).toBe(404);

    const invalidCreate = await request(app)
      .post('/api/admin/submissions')
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, youtubeUrl: 'https://vimeo.com/123' });
    expect(invalidCreate.status).toBe(422);
    expect(invalidCreate.body.fieldErrors.youtubeUrl).toBeTruthy();

    const invalidDeployment = await request(app)
      .post('/api/admin/submissions')
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, deploymentUrl: 'http://localhost:3000' });
    expect(invalidDeployment.status).toBe(422);
    expect(invalidDeployment.body.fieldErrors.deploymentUrl).toBeTruthy();
  });

  it('data lama tanpa tautan tetap tampil di publik & admin, lalu dapat dilengkapi lewat edit', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-lama', githubUrl: null, deploymentUrl: null });

    const publicDetail = await request(app).get('/api/submissions/sub-lama');
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data).toMatchObject({ githubUrl: null, deploymentUrl: null });

    const adminList = await request(app).get('/api/admin/submissions').set('Cookie', cookie);
    expect(adminList.body.data[0]).toMatchObject({ id: 'sub-lama', githubUrl: null, deploymentUrl: null });

    // Edit tanpa tautan ditolak karena tautan wajib diisi untuk kiriman/edit.
    const rejected = await request(app)
      .put('/api/admin/submissions/sub-lama')
      .set('Cookie', cookie)
      .send({ members: ['Tim Lama'], institution: 'SMAN 1 Cilegon', youtubeUrl: 'https://youtu.be/WhWc3b3KhnY' });
    expect(rejected.status).toBe(422);
    expect(rejected.body.fieldErrors.githubUrl).toBeTruthy();
    expect(rejected.body.fieldErrors.deploymentUrl).toBeTruthy();

    const completed = await request(app)
      .put('/api/admin/submissions/sub-lama')
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, members: ['Tim Lama'] });
    expect(completed.status).toBe(200);
    expect(completed.body.data).toMatchObject({
      id: 'sub-lama',
      githubUrl: 'https://github.com/tim-uji/repo-uji',
      deploymentUrl: 'https://tim-uji.vercel.app',
    });
  });

  it('daftar admin (submissions, scores, users) memuat data internal tanpa hash password', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

    const emptyScores = await request(app).get('/api/admin/scores').set('Cookie', cookie);
    expect(emptyScores.status).toBe(200);
    expect(emptyScores.body.data).toEqual([]);

    await request(app).post('/api/penilaian/sub-1').set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    const scores = await request(app).get('/api/admin/scores').set('Cookie', cookie);
    expect(scores.status).toBe(200);
    expect(scores.body.data).toHaveLength(1);
    expect(Object.keys(scores.body.data[0]).sort()).toEqual(ADMIN_SCORE_KEYS);
    expect(scores.body.data[0].isDefault).toBeUndefined();
    expect(scores.body.data[0].scoredBy).toBeUndefined();
    expect(scores.body.data[0].session1).toBeNull();
    expect(scores.body.data[0].session2.scores.liveDemo).toBe(90);

    const users = await request(app).get('/api/admin/users').set('Cookie', cookie);
    expect(users.status).toBe(200);
    expect(users.body.data).toHaveLength(1);
    expect(users.body.data[0].password_hash).toBeUndefined();
    expect(JSON.stringify(users.body)).not.toContain('$2b$');
  });

  it('DELETE /api/admin/participants wajib konfirmasi eksplisit lalu menghapus seluruh karya & penilaian tanpa menyentuh akun admin', async () => {
    const { app, db, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const p1 = await request(app).post('/api/admin/submissions').set('Cookie', cookie).send(VALID_SUBMISSION_PAYLOAD);
    const p2 = await request(app).post('/api/admin/submissions').set('Cookie', cookie).send({
      ...VALID_SUBMISSION_PAYLOAD,
      members: ['Tim Kedua'],
    });
    await request(app).post(`/api/penilaian/${p1.body.data.id}`).set('Cookie', cookie).send(VALID_SCORE_PAYLOAD);
    await request(app)
      .post(`/api/penilaian/${p2.body.data.id}`)
      .set('Cookie', cookie)
      .send(SESSION1_PAYLOAD);

    // Tanpa konfirmasi / konfirmasi salah → 422 dan data tetap utuh.
    const missingConfirm = await request(app).delete('/api/admin/participants').set('Cookie', cookie);
    expect(missingConfirm.status).toBe(422);
    expect(missingConfirm.body.fieldErrors.confirm).toBeTruthy();

    const wrongConfirm = await request(app)
      .delete('/api/admin/participants')
      .set('Cookie', cookie)
      .send({ confirm: 'hapus semua karya' });
    expect(wrongConfirm.status).toBe(422);
    expect(wrongConfirm.body.error).toBeTruthy();
    expect(wrongConfirm.body.fieldErrors.confirm).toBeTruthy();
    expect(repo.listAdminSubmissions()).toHaveLength(2);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(2);

    const cleared = await request(app)
      .delete('/api/admin/participants')
      .set('Cookie', cookie)
      .send({ confirm: 'HAPUS SEMUA KARYA' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data).toEqual({ removed: 2, removedScores: 2 });
    expect(repo.listAdminSubmissions()).toEqual([]);
    expect(repo.listAdminScores()).toEqual([]);
    expect(repo.listPublicSubmissions()).toEqual([]);
    expect(repo.listPublicScores()).toEqual([]);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(1);

    const again = await request(app)
      .delete('/api/admin/participants')
      .set('Cookie', cookie)
      .send({ confirm: 'HAPUS SEMUA KARYA' });
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual({ removed: 0, removedScores: 0 });
  });

  it('endpoint demo lama (hide/restore/restore-all/reset) sudah tidak tersedia', async () => {
    const { app, db, repo } = await createTestContext();
    repo.setPublicGalleryEnabled(true);
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

    const legacyRequests = [
      ['post', '/api/admin/submissions/sub-1/hide'],
      ['post', '/api/admin/submissions/sub-1/restore'],
      ['post', '/api/admin/demo/restore-all'],
      ['post', '/api/admin/reset'],
    ];
    for (const [method, path] of legacyRequests) {
      const res = await request(app)[method](path).set('Cookie', cookie).send({});
      expect(res.status, path).toBe(404);
    }

    // Data tidak berubah oleh percobaan endpoint lama.
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(1);
    expect((await request(app).get('/api/submissions/sub-1')).status).toBe(200);
  });
});
