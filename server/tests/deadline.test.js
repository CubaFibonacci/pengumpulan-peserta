import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  DEFAULT_SUBMISSION_DEADLINE,
} from '../utils/deadline.js';
import {
  VALID_SUBMISSION_PAYLOAD,
  createTestContext,
  insertSubmission,
  loginAdmin,
} from './helpers.js';

const PAST_DEADLINE = '2020-01-01T00:00:00+07:00';
const FUTURE_DEADLINE = '2999-12-31T23:59:59+07:00';

describe('GET /api/status — status batas pengumpulan publik', () => {
  it('terbuka + label WIB yang benar saat deadline belum lewat', async () => {
    const { app } = await createTestContext({
      configOverrides: { SUBMISSION_DEADLINE: FUTURE_DEADLINE },
    });

    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      isClosed: false,
      deadline: FUTURE_DEADLINE,
    });
    expect(typeof res.body.data.deadlineLabel).toBe('string');
    expect(res.body.data.deadlineLabel).toContain('WIB');
    expect(typeof res.body.data.serverTime).toBe('string');
    expect(Number.isNaN(new Date(res.body.data.serverTime).getTime())).toBe(false);
  });

  it('menandai isClosed=true saat deadline sudah lewat', async () => {
    const { app } = await createTestContext({
      configOverrides: { SUBMISSION_DEADLINE: PAST_DEADLINE },
    });

    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body.data.isClosed).toBe(true);
    expect(res.body.data.deadline).toBe(PAST_DEADLINE);
  });

  it('nilai default (tanpa env) memakai 23 Desember 2026 23:59 WIB', async () => {
    const { app } = await createTestContext({
      configOverrides: { SUBMISSION_DEADLINE: undefined },
    });
    // Simulasikan waktu sebelum tenggat agar tes tidak bergantung tanggal sistem.
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-23T16:59:59.000Z').getTime());
    try {
      const res = await request(app).get('/api/status');
      expect(res.body.data.deadline).toBe(DEFAULT_SUBMISSION_DEADLINE);
      expect(res.body.data.deadline).toBe('2026-12-23T23:59:59+07:00');
      expect(res.body.data.deadlineLabel).toBe('23 Desember 2026 pukul 23:59 WIB');
      expect(res.body.data.isClosed).toBe(false);
    } finally {
      nowSpy.mockRestore();
    }
  });
});

describe('POST /api/submissions — penutupan otomatis setelah deadline', () => {
  it('menolak kiriman karya setelah deadline dengan 403 dan pesan jelas', async () => {
    const { app } = await createTestContext({
      configOverrides: { SUBMISSION_DEADLINE: PAST_DEADLINE },
    });

    const res = await request(app).post('/api/submissions').send(VALID_SUBMISSION_PAYLOAD);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('SUBMISSION_CLOSED');
    expect(res.body.isClosed).toBe(true);
    expect(res.body.error).toMatch(/Pengumpulan karya PADECO 2026 telah ditutup pada/i);
    expect(res.body.error).toMatch(/WIB\.$/);

    // Payload valid pun tidak menambah karya ke galeri setelah ditutup.
    const list = await request(app).get('/api/submissions');
    expect(list.body.data).toEqual([]);
  });

  it('tetap menerima kiriman karya sebelum deadline', async () => {
    const { app, repo } = await createTestContext({
      configOverrides: { SUBMISSION_DEADLINE: FUTURE_DEADLINE },
    });
    repo.setPublicGalleryEnabled(true);

    const res = await request(app).post('/api/submissions').send(VALID_SUBMISSION_PAYLOAD);
    expect(res.status).toBe(201);
    expect(res.body.data.id).toMatch(/^sub-/);

    const list = await request(app).get('/api/submissions');
    expect(list.body.data).toHaveLength(1);
  });
});

describe('akses tetap berjalan meski pengumpulan ditutup', () => {
  it('galeri publik, login admin, dan operasi tulis admin tetap berfungsi', async () => {
    const { app, db, repo } = await createTestContext({
      configOverrides: { SUBMISSION_DEADLINE: PAST_DEADLINE },
    });
    insertSubmission(db, { id: 'sub-1' });
    repo.setPublicGalleryEnabled(true);

    // Galeri publik tetap dapat dibaca.
    const list = await request(app).get('/api/submissions');
    expect(list.status).toBe(200);
    expect(list.body.data.map((item) => item.id)).toEqual(['sub-1']);
    expect((await request(app).get('/api/submissions/sub-1')).status).toBe(200);

    // Login admin tetap berhasil.
    const { cookie } = await loginAdmin(app);
    expect(cookie).toBeTruthy();
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);

    // Dashboard admin tetap dapat menambah & mengedit karya.
    const created = await request(app)
      .post('/api/admin/submissions')
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, members: ['Tim Admin'] });
    expect(created.status).toBe(201);

    const updated = await request(app)
      .put(`/api/admin/submissions/${created.body.data.id}`)
      .set('Cookie', cookie)
      .send({ ...VALID_SUBMISSION_PAYLOAD, members: ['Tim Admin Diperbarui'] });
    expect(updated.status).toBe(200);
    expect(updated.body.data.members[0]).toBe('Tim Admin Diperbarui');
  });
});
