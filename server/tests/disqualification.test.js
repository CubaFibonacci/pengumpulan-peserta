import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  createJuriUser,
  createTestContext,
  insertSubmission,
  loginAdmin,
} from './helpers.js';

const VALID_REASON = 'Pelanggaran aturan periode pengerjaan 17-23 Desember 2026.';
const ALL_SCORES = { liveDemo: 90, functionality: 88, uiux: 87, technical: 86, presentation: 85 };

async function setupScored() {
  const ctx = await createTestContext();
  const { db, repo } = ctx;
  insertSubmission(db, { id: 'sub-1', members: ['Tim Satu'], institution: 'SMAN 1 Cilegon' });
  insertSubmission(db, { id: 'sub-2', members: ['Tim Dua'], institution: 'SMAN 2 Serang' });
  repo.upsertSessionScore('sub-1', 2, { scores: ALL_SCORES, note: 'final sub-1' }, 1);
  repo.upsertSessionScore('sub-2', 2, { scores: { ...ALL_SCORES, liveDemo: 80 }, note: 'final sub-2' }, 1);
  const { cookie } = await loginAdmin(ctx.app);
  return { ...ctx, cookie };
}

describe('diskualifikasi (DIS) — proteksi & validasi', () => {
  it('endpoint DIS memerlukan JWT admin (401 tanpa sesi, 403 untuk role juri)', async () => {
    const { app, db } = await createTestContext();
    insertSubmission(db, { id: 'sub-1' });

    expect(
      (await request(app).patch('/api/admin/submissions/sub-1/disqualify').send({ reason: VALID_REASON }))
        .status,
    ).toBe(401);
    expect((await request(app).patch('/api/admin/submissions/sub-1/reinstate')).status).toBe(401);
    expect(
      (await request(app).patch('/api/submissions/sub-1/disqualify').send({ reason: VALID_REASON }))
        .status,
    ).toBe(401);

    const juri = await createJuriUser(db);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: juri.username, password: juri.password });
    const juriCookie = (login.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]).join('; ');

    expect(
      (
        await request(app)
          .patch('/api/admin/submissions/sub-1/disqualify')
          .set('Cookie', juriCookie)
          .send({ reason: VALID_REASON })
      ).status,
    ).toBe(403);
  });

  it('menolak id tidak valid / karya tidak ada (404) dan tidak mengubah data', async () => {
    const { app, db, cookie } = await setupScored();

    const badId = await request(app)
      .patch('/api/admin/submissions/bad%20id/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });
    expect(badId.status).toBe(404);

    const missing = await request(app)
      .patch('/api/admin/submissions/tidak-ada/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });
    expect(missing.status).toBe(404);

    expect(db.prepare('SELECT COALESCE(SUM(disqualified), 0) AS total FROM submissions').get().total).toBe(0);
  });

  it('mewajibkan alasan minimal beberapa karakter (422) & tidak menyentuh data', async () => {
    const { app, db, cookie } = await setupScored();

    for (const body of [{}, { reason: '' }, { reason: '   ' }, { reason: 'singkat' }, { reason: 42 }]) {
      const res = await request(app)
        .patch('/api/admin/submissions/sub-1/disqualify')
        .set('Cookie', cookie)
        .send(body);
      expect(res.status, JSON.stringify(body)).toBe(422);
      expect(res.body.fieldErrors.reason).toBeTruthy();
    }

    expect(db.prepare('SELECT disqualified FROM submissions WHERE id = ?').get('sub-1').disqualified).toBe(0);
  });
});

describe('diskualifikasi (DIS) — flag status + jejak audit (tanpa hapus data)', () => {
  it('menandai DIS dengan alasan, timestamp, dan pelaku (JWT), tanpa menghapus karya/penilaian', async () => {
    const { app, db, cookie } = await setupScored();
    const scoresBefore = db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total;

    const res = await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 'sub-1', isDisqualified: true, disqualifiedReason: VALID_REASON });
    expect(Number.isNaN(new Date(res.body.data.disqualifiedAt).getTime())).toBe(false);
    expect(res.body.data.disqualifiedBy).toBe(1);

    // Data peserta & penilaian tetap utuh (tanpa DELETE/TRUNCATE).
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS total FROM session_scores').get().total).toBe(scoresBefore);
    const stored = db.prepare('SELECT * FROM submissions WHERE id = ?').get('sub-1');
    expect(stored.disqualified).toBe(1);
    expect(stored.disqualified_reason).toBe(VALID_REASON);

    // Daftar admin menandai status DIS + menyertakan alasan untuk audit.
    const adminList = await request(app).get('/api/admin/submissions').set('Cookie', cookie);
    const adminItem = adminList.body.data.find((item) => item.id === 'sub-1');
    expect(adminItem.isDisqualified).toBe(true);
    expect(adminItem.disqualifiedReason).toBe(VALID_REASON);
  });

  it('alasan disanitasi dari HTML/karakter kontrol', async () => {
    const { app, db, cookie } = await setupScored();

    const res = await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: '<script>alert(1)</script> Pelanggaran periode pengerjaan 17-23 Desember 2026' });

    expect(res.status).toBe(200);
    expect(res.body.data.disqualifiedReason).not.toMatch(/[<>]/);
    expect(res.body.data.disqualifiedReason).not.toContain('script');
    expect(res.body.data.disqualifiedReason).toContain('Pelanggaran');
    expect(db.prepare('SELECT disqualified_reason FROM submissions WHERE id = ?').get('sub-1').disqualified_reason).not.toMatch(/[<>]/);
  });

  it('409 saat sudah DIS (audit lama tidak terimpa), lalu reinstate mengembalikan status aktif', async () => {
    const { app, db, cookie } = await setupScored();

    const first = await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });
    expect(first.status).toBe(200);
    const originalAt = first.body.data.disqualifiedAt;

    const again = await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: 'Alasan pengganti yang tidak boleh menimpa audit lama ini' });
    expect(again.status).toBe(409);
    expect(db.prepare('SELECT disqualified_at FROM submissions WHERE id = ?').get('sub-1').disqualified_at).toBe(originalAt);

    const reinstate = await request(app)
      .patch('/api/admin/submissions/sub-1/reinstate')
      .set('Cookie', cookie);
    expect(reinstate.status).toBe(200);
    expect(reinstate.body.data).toMatchObject({
      id: 'sub-1',
      isDisqualified: false,
      disqualifiedReason: null,
      disqualifiedAt: null,
      disqualifiedBy: null,
    });

    const notDisqualified = await request(app)
      .patch('/api/admin/submissions/sub-1/reinstate')
      .set('Cookie', cookie);
    expect(notDisqualified.status).toBe(409);
  });

  it('alias spesifikasi PATCH /api/submissions/:id/disqualify & /reinstate berfungsi', async () => {
    const { app, db, cookie } = await setupScored();

    const res = await request(app)
      .patch('/api/submissions/sub-2/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });
    expect(res.status).toBe(200);
    expect(res.body.data.isDisqualified).toBe(true);

    const reinstate = await request(app).patch('/api/submissions/sub-2/reinstate').set('Cookie', cookie);
    expect(reinstate.status).toBe(200);
    expect(reinstate.body.data.isDisqualified).toBe(false);
    expect(db.prepare('SELECT disqualified FROM submissions WHERE id = ?').get('sub-2').disqualified).toBe(0);
  });
});

describe('diskualifikasi (DIS) — dampak ke penilaian & leaderboard', () => {
  it('peserta DIS dikecualikan dari peringkat admin Top 5 (rank null) namun tetap tampil dengan label & alasan', async () => {
    const { app, cookie } = await setupScored();

    await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });

    const res = await request(app).get('/api/admin/leaderboard').set('Cookie', cookie);
    expect(res.status).toBe(200);

    const byId = new Map(res.body.data.entries.map((e) => [e.submissionId, e]));
    // sub-1 sebelumnya skor tertinggi → kini tanpa peringkat & bertanda DIS.
    expect(byId.get('sub-1').rank).toBeNull();
    expect(byId.get('sub-1').isDisqualified).toBe(true);
    expect(byId.get('sub-1').disqualifiedReason).toBe(VALID_REASON);
    // sub-2 tetap berperingkat (kandidat juara aktif).
    expect(byId.get('sub-2').rank).toBe(1);
    expect(byId.get('sub-2').isDisqualified).toBe(false);

    expect(res.body.data.summary.disqualifiedCount).toBe(1);
    expect(res.body.data.summary.rankedCount).toBe(1);
  });

  it('setelah reinstate, peserta DIS kembali masuk peringkat', async () => {
    const { app, cookie } = await setupScored();

    await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });
    await request(app).patch('/api/admin/submissions/sub-1/reinstate').set('Cookie', cookie);

    const res = await request(app).get('/api/admin/leaderboard').set('Cookie', cookie);
    const byId = new Map(res.body.data.entries.map((e) => [e.submissionId, e]));
    expect(byId.get('sub-1').isDisqualified).toBe(false);
    expect(byId.get('sub-1').rank).toBe(1);
    expect(res.body.data.summary.disqualifiedCount).toBe(0);
  });

  it('leaderboard publik tidak pernah menampilkan peserta DIS sebagai pemenang/peringkat', async () => {
    const { app, db, cookie } = await setupScored();
    db.prepare("UPDATE settings SET value = 'true' WHERE key = 'public_gallery_enabled'").run();
    db.prepare("UPDATE settings SET value = 'true' WHERE key = 'leaderboard_published'").run();

    await request(app)
      .patch('/api/admin/submissions/sub-1/disqualify')
      .set('Cookie', cookie)
      .send({ reason: VALID_REASON });

    const res = await request(app).get('/api/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.leaderboardPublished).toBe(true);

    const ids = res.body.data.map((entry) => entry.submissionId);
    expect(ids).not.toContain('sub-1');
    expect(ids).toContain('sub-2');
    expect(res.body.disqualified).toHaveLength(1);
    expect(res.body.disqualified[0]).toMatchObject({
      submissionId: 'sub-1',
      rank: null,
      status: 'disqualified',
      session1Score: null,
      session2Score: null,
      finalScore: null,
    });
    expect(res.body.disqualified[0].disqualifiedReason).toBeTruthy();
    expect(JSON.stringify(res.body)).toContain(VALID_REASON);

    // Galeri publik memuat karyanya dengan penanda DIS beserta alasan aslinya.
    const gallery = await request(app).get('/api/submissions');
    const item = gallery.body.data.find((entry) => entry.id === 'sub-1');
    expect(item.isDisqualified).toBe(true);
    expect(item.disqualifiedReason).toBe(VALID_REASON);
    expect(item.disqualifiedBy).toBeUndefined();
  });
});
