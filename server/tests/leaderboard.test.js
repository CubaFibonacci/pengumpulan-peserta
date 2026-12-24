import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  createJuriUser,
  createTestContext,
  insertSubmission,
  loginAdmin,
} from './helpers.js';

/** Skor Sesi 2 (0–100) dari 5 kriteria berbobot. */
function finalScore({ liveDemo, functionality, uiux, technical, presentation }) {
  return (liveDemo * 30 + functionality * 20 + uiux * 10 + technical * 25 + presentation * 15) / 100;
}

describe('leaderboard — pengaturan publikasi', () => {
  it('default leaderboard_published = false dan muncul di GET /api/status', async () => {
    const { app, db } = await createTestContext();

    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('leaderboard_published');
    expect(row).toEqual({ value: 'false' });

    const status = await request(app).get('/api/status');
    expect(status.status).toBe(200);
    expect(status.body.data.leaderboardPublished).toBe(false);
  });

  it('endpoint leaderboard admin & toggle publikasi dilindungi JWT admin', async () => {
    const { app, db } = await createTestContext();

    expect((await request(app).get('/api/admin/leaderboard')).status).toBe(401);
    expect((await request(app).get('/api/admin/settings/leaderboard')).status).toBe(401);
    expect(
      (await request(app).patch('/api/admin/settings/leaderboard').send({ enabled: true })).status,
    ).toBe(401);

    const juri = await createJuriUser(db);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: juri.username, password: juri.password });
    const juriCookie = (login.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]).join('; ');

    expect((await request(app).get('/api/admin/leaderboard').set('Cookie', juriCookie)).status).toBe(
      403,
    );
    expect(
      (
        await request(app)
          .patch('/api/admin/settings/leaderboard')
          .set('Cookie', juriCookie)
          .send({ enabled: true })
      ).status,
    ).toBe(403);
  });

  it('admin dapat mempublikasikan & menyembunyikan lewat PATCH/PUT dengan validasi', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);

    const initial = await request(app).get('/api/admin/settings/leaderboard').set('Cookie', cookie);
    expect(initial.status).toBe(200);
    expect(initial.body.data.leaderboardPublished).toBe(false);

    const invalid = await request(app)
      .patch('/api/admin/settings/leaderboard')
      .set('Cookie', cookie)
      .send({ enabled: 'bukan-boolean' });
    expect(invalid.status).toBe(422);
    expect(
      db.prepare('SELECT value FROM settings WHERE key = ?').get('leaderboard_published').value,
    ).toBe('false');

    const published = await request(app)
      .patch('/api/admin/settings/leaderboard')
      .set('Cookie', cookie)
      .send({ enabled: true });
    expect(published.status).toBe(200);
    expect(published.body.data.leaderboardPublished).toBe(true);

    const statusOpen = await request(app).get('/api/status');
    expect(statusOpen.body.data.leaderboardPublished).toBe(true);

    const hidden = await request(app)
      .put('/api/admin/settings/leaderboard')
      .set('Cookie', cookie)
      .send({ enabled: false });
    expect(hidden.status).toBe(200);
    expect(hidden.body.data.leaderboardPublished).toBe(false);
  });
});

describe('leaderboard — peringkat & tie-breaker (admin)', () => {
  async function setup() {
    const ctx = await createTestContext();
    const { db, repo } = ctx;

    // sub-a & sub-b seri nilai final (76,9); sub-a menang tie-breaker skor liveDemo.
    insertSubmission(db, {
      id: 'sub-a',
      members: ['Tim Alpha'],
      institution: 'SMAN 1 Cilegon',
      createdAt: '2026-12-20T01:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-b',
      members: ['Tim Beta'],
      institution: 'SMAN 2 Serang',
      createdAt: '2026-12-20T02:00:00.000Z',
    });
    repo.upsertSessionScore(
      'sub-a',
      2,
      { scores: { liveDemo: 93, functionality: 80, uiux: 80, technical: 80, presentation: 80 }, note: '' },
      1,
    );
    repo.upsertSessionScore(
      'sub-b',
      2,
      { scores: { liveDemo: 86, functionality: 83, uiux: 83, technical: 83, presentation: 83 }, note: '' },
      1,
    );

    // sub-c & sub-d skor identik (80); sub-c menang karena submit paling awal.
    insertSubmission(db, {
      id: 'sub-c',
      members: ['Tim Gamma'],
      institution: 'SMK 1 Cilegon',
      createdAt: '2026-12-20T03:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-d',
      members: ['Tim Delta'],
      institution: 'SMK 2 Cilegon',
      createdAt: '2026-12-20T04:00:00.000Z',
    });
    const equal = { liveDemo: 80, functionality: 80, uiux: 80, technical: 80, presentation: 80 };
    repo.upsertSessionScore('sub-c', 2, { scores: equal, note: '' }, 1);
    repo.upsertSessionScore('sub-d', 2, { scores: equal, note: '' }, 1);

    // sub-e baru dinilai Sesi 1; sub-f belum dinilai.
    insertSubmission(db, {
      id: 'sub-e',
      members: ['Tim Epsilon'],
      institution: 'SMA 3 Cilegon',
      createdAt: '2026-12-20T05:00:00.000Z',
    });
    repo.upsertSessionScore(
      'sub-e',
      1,
      { scores: { liveDemo: 90, functionality: 90, uiux: 90 }, note: 'kurasi internal' },
      1,
    );
    insertSubmission(db, {
      id: 'sub-f',
      members: ['Tim Zeta'],
      institution: 'SMA 4 Cilegon',
      createdAt: '2026-12-20T06:00:00.000Z',
    });

    const { cookie } = await loginAdmin(ctx.app);
    return { ...ctx, cookie };
  }

  it('mengurutkan skor final tertinggi dengan tie-breaker deterministik', async () => {
    const { app, cookie } = await setup();
    const res = await request(app).get('/api/admin/leaderboard').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('final');
    expect(res.body.leaderboardPublished).toBe(false);

    const entries = res.body.data.entries;
    expect(entries.map((e) => e.submissionId).slice(0, 4)).toEqual([
      'sub-a',
      'sub-b',
      'sub-c',
      'sub-d',
    ]);

    const byId = new Map(entries.map((e) => [e.submissionId, e]));
    expect(byId.get('sub-a').rank).toBe(1);
    expect(byId.get('sub-b').rank).toBe(2);
    expect(byId.get('sub-c').rank).toBe(3);
    expect(byId.get('sub-d').rank).toBe(4);
    expect(byId.get('sub-a').finalScore).toBeCloseTo(
      finalScore({ liveDemo: 93, functionality: 80, uiux: 80, technical: 80, presentation: 80 }),
      5,
    );
    expect(byId.get('sub-a').finalScore).toBeCloseTo(byId.get('sub-b').finalScore, 5);
    expect(byId.get('sub-a').liveDemoFinal).toBeGreaterThan(byId.get('sub-b').liveDemoFinal);

    // Peserta belum lengkap tetap tampil dengan badge statusnya tanpa peringkat.
    expect(byId.get('sub-e').rank).toBeNull();
    expect(byId.get('sub-e').status).toBe('session1');
    expect(byId.get('sub-e').session1).not.toBeNull();
    expect(byId.get('sub-f').rank).toBeNull();
    expect(byId.get('sub-f').status).toBe('unscored');

    expect(res.body.data.summary).toMatchObject({
      total: 6,
      finalCount: 4,
      session1OnlyCount: 1,
      unscoredCount: 1,
      rankedCount: 4,
    });
  });

  it('mode session1 memeringkatkan berdasarkan skor Sesi 1 (Kurasi)', async () => {
    const { app, cookie } = await setup();
    const res = await request(app)
      .get('/api/admin/leaderboard?mode=session1')
      .set('Cookie', cookie);

    expect(res.body.data.mode).toBe('session1');
    const byId = new Map(res.body.data.entries.map((e) => [e.submissionId, e]));
    expect(byId.get('sub-e').rank).toBe(1);
    expect(byId.get('sub-e').session1Score).toBeCloseTo(90, 5);
    // Peserta yang hanya punya skor final tidak masuk peringkat mode Sesi 1.
    expect(byId.get('sub-a').rank).toBeNull();
    expect(byId.get('sub-f').rank).toBeNull();
  });

  it('mode tidak dikenal jatuh ke peringkat final', async () => {
    const { app, cookie } = await setup();
    const res = await request(app).get('/api/admin/leaderboard?mode=aneh').set('Cookie', cookie);
    expect(res.body.data.mode).toBe('final');
  });
});

describe('leaderboard — publikasi & proteksi data publik', () => {
  it('tidak membocorkan peringkat/nama saat belum dipublikasikan', async () => {
    const { app, db, repo } = await createTestContext();
    insertSubmission(db, {
      id: 'sub-rahasia',
      members: ['Nama Peserta Rahasia'],
      institution: 'Sekolah Rahasia',
    });
    repo.upsertSessionScore(
      'sub-rahasia',
      2,
      {
        scores: { liveDemo: 90, functionality: 90, uiux: 90, technical: 90, presentation: 90 },
        note: 'catatan rahasia',
      },
      1,
    );

    const res = await request(app).get('/api/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], leaderboardPublished: false });
    expect(JSON.stringify(res.body)).not.toContain('Nama Peserta Rahasia');
  });

  it('setelah dipublikasikan mengirim skor Sesi 1/Final & status tanpa catatan internal Sesi 1', async () => {
    const { app, db, repo } = await createTestContext();
    insertSubmission(db, {
      id: 'sub-1',
      members: ['Tim Satu'],
      institution: 'SMAN 1 Cilegon',
      createdAt: '2026-12-20T01:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-2',
      members: ['Tim Kurasi'],
      institution: 'SMAN 2 Cilegon',
      createdAt: '2026-12-20T02:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-3',
      members: ['Tim Baru'],
      institution: 'SMAN 3 Cilegon',
      createdAt: '2026-12-20T03:00:00.000Z',
    });
    repo.upsertSessionScore(
      'sub-1',
      1,
      { scores: { liveDemo: 70, functionality: 60, uiux: 50 }, note: 'catatan kurasi internal' },
      1,
    );
    repo.upsertSessionScore(
      'sub-1',
      2,
      {
        scores: { liveDemo: 95, functionality: 90, uiux: 88, technical: 92, presentation: 85 },
        note: 'catatan final publik',
      },
      1,
    );
    repo.upsertSessionScore(
      'sub-2',
      1,
      { scores: { liveDemo: 90, functionality: 80, uiux: 70 }, note: 'rahasia kurasi tim 2' },
      1,
    );

    const { cookie } = await loginAdmin(app);
    await request(app)
      .patch('/api/admin/settings/leaderboard')
      .set('Cookie', cookie)
      .send({ enabled: true });

    const status = await request(app).get('/api/status');
    expect(status.body.data.leaderboardPublished).toBe(true);

    const res = await request(app).get('/api/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.leaderboardPublished).toBe(true);
    expect(res.body.data).toHaveLength(3);

    const expectedKeys = [
      'createdAt',
      'finalScore',
      'institution',
      'leadName',
      'members',
      'rank',
      'session1Score',
      'session2Score',
      'status',
      'submissionId',
    ].sort();

    const byId = new Map(res.body.data.map((entry) => [entry.submissionId, entry]));
    for (const entry of res.body.data) {
      expect(Object.keys(entry).sort()).toEqual(expectedKeys);
    }

    const finalEntry = byId.get('sub-1');
    expect(finalEntry).toMatchObject({
      submissionId: 'sub-1',
      rank: 1,
      leadName: 'Tim Satu',
      institution: 'SMAN 1 Cilegon',
      status: 'final',
    });
    expect(finalEntry.session1Score).toBeCloseTo((70 * 30 + 60 * 20 + 50 * 10) / 60, 5);
    expect(finalEntry.session2Score).toBeCloseTo(91.05, 5);
    expect(finalEntry.finalScore).toBeCloseTo(91.05, 5);

    const session1Entry = byId.get('sub-2');
    expect(session1Entry).toMatchObject({
      submissionId: 'sub-2',
      rank: 2,
      leadName: 'Tim Kurasi',
      institution: 'SMAN 2 Cilegon',
      status: 'session1',
      session2Score: null,
      finalScore: null,
    });
    expect(session1Entry.session1Score).toBeCloseTo((90 * 30 + 80 * 20 + 70 * 10) / 60, 5);

    const unscoredEntry = byId.get('sub-3');
    expect(unscoredEntry).toMatchObject({
      submissionId: 'sub-3',
      rank: null,
      leadName: 'Tim Baru',
      institution: 'SMAN 3 Cilegon',
      status: 'unscored',
      session1Score: null,
      session2Score: null,
      finalScore: null,
    });

    expect(res.body.disqualified).toEqual([]);
    expect(JSON.stringify(res.body)).not.toContain('catatan kurasi internal');
    expect(JSON.stringify(res.body)).not.toContain('rahasia kurasi tim 2');
    expect(JSON.stringify(res.body)).not.toContain('note');
  });

  it('saat masih Sesi 1 (belum ada nilai Final), peringkat tetap berurutan #1, #2, dst. dan DIS dipisah', async () => {
    const { app, db, repo } = await createTestContext();
    insertSubmission(db, {
      id: 'sub-s1-a',
      members: ['Tim Kurasi A'],
      institution: 'SMAN 1 Cilegon',
      createdAt: '2026-12-20T01:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-s1-b',
      members: ['Tim Kurasi B'],
      institution: 'SMAN 2 Cilegon',
      createdAt: '2026-12-20T02:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-unscored',
      members: ['Tim Belum Dinilai'],
      institution: 'SMAN 3 Cilegon',
      createdAt: '2026-12-20T03:00:00.000Z',
    });
    insertSubmission(db, {
      id: 'sub-dis',
      members: ['Tim DIS'],
      institution: 'SMAN 4 Cilegon',
      createdAt: '2026-12-20T04:00:00.000Z',
    });

    repo.upsertSessionScore(
      'sub-s1-a',
      1,
      { scores: { liveDemo: 80, functionality: 80, uiux: 80 }, note: 'internal a' },
      1,
    );
    repo.upsertSessionScore(
      'sub-s1-b',
      1,
      { scores: { liveDemo: 95, functionality: 90, uiux: 85 }, note: 'internal b' },
      1,
    );
    repo.upsertSessionScore(
      'sub-dis',
      1,
      { scores: { liveDemo: 100, functionality: 100, uiux: 100 }, note: 'internal dis' },
      1,
    );

    const { cookie } = await loginAdmin(app);
    await request(app)
      .patch('/api/admin/submissions/sub-dis/disqualify')
      .set('Cookie', cookie)
      .send({ reason: 'Alasan rahasia audit panitia 12345' });
    await request(app)
      .patch('/api/admin/settings/leaderboard')
      .set('Cookie', cookie)
      .send({ enabled: true });

    const res = await request(app).get('/api/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.leaderboardPublished).toBe(true);
    expect(res.body.data.map((entry) => [entry.submissionId, entry.rank, entry.status])).toEqual([
      ['sub-s1-b', 1, 'session1'],
      ['sub-s1-a', 2, 'session1'],
      ['sub-unscored', null, 'unscored'],
    ]);

    expect(res.body.disqualified).toHaveLength(1);
    expect(res.body.disqualified[0]).toMatchObject({
      submissionId: 'sub-dis',
      rank: null,
      leadName: 'Tim DIS',
      institution: 'SMAN 4 Cilegon',
      status: 'disqualified',
      session1Score: null,
      session2Score: null,
      finalScore: null,
    });
    expect(res.body.disqualified[0].disqualifiedReason).toBeTruthy();
    expect(res.body.disqualified[0].disqualifiedReason).toBe(
      'Alasan rahasia audit panitia 12345',
    );
    expect(JSON.stringify(res.body)).toContain('Alasan rahasia audit panitia 12345');
    expect(JSON.stringify(res.body)).not.toContain('internal a');
    expect(JSON.stringify(res.body)).not.toContain('internal b');
    expect(JSON.stringify(res.body)).not.toContain('internal dis');
  });
});

