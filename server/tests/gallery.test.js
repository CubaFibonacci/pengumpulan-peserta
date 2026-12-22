import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  VALID_SCORE_PAYLOAD,
  VALID_SUBMISSION_PAYLOAD,
  createTestContext,
  insertSubmission,
  loginAdmin,
} from './helpers.js';

describe('pengaturan galeri publik (settings)', () => {
  it('default public_gallery_enabled = false dan tersimpan di tabel settings', async () => {
    const { app, db } = await createTestContext();

    const row = db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('public_gallery_enabled');
    expect(row).toEqual({ value: 'false' });

    const status = await request(app).get('/api/status');
    expect(status.status).toBe(200);
    expect(status.body.data.galleryPublished).toBe(false);
  });

  it('saat tersembunyi, GET /api/submissions tidak membocorkan karya, nama, maupun tautan', async () => {
    const { app, db, repo } = await createTestContext();
    insertSubmission(db, {
      id: 'sub-rahasia',
      members: ['Nama Peserta Rahasia'],
      institution: 'Sekolah Rahasia',
      githubUrl: 'https://github.com/rahasia/repo',
      deploymentUrl: 'https://rahasia.example.com',
    });
    repo.upsertScore('sub-rahasia', VALID_SCORE_PAYLOAD, 1);

    const list = await request(app).get('/api/submissions');
    expect(list.status).toBe(200);
    expect(list.body).toEqual({ data: [], galleryPublished: false, count: 1 });
    expect(JSON.stringify(list.body)).not.toContain('Nama Peserta Rahasia');
    expect(JSON.stringify(list.body)).not.toContain('WhWc3b3KhnY');
    expect(JSON.stringify(list.body)).not.toContain('github.com');
    expect(JSON.stringify(list.body)).not.toContain('rahasia.example.com');

    const detail = await request(app).get('/api/submissions/sub-rahasia');
    expect(detail.status).toBe(404);

    const scoreDetail = await request(app).get('/api/submissions/sub-rahasia/penilaian');
    expect(scoreDetail.status).toBe(404);

    const scores = await request(app).get('/api/scores');
    expect(scores.status).toBe(200);
    expect(scores.body).toEqual({ data: [], galleryPublished: false });
  });

  it('POST /api/submissions saat tersembunyi tetap menerima karya, menambah count, tetapi tidak menampilkannya', async () => {
    const { app } = await createTestContext();

    const created = await request(app).post('/api/submissions').send(VALID_SUBMISSION_PAYLOAD);
    expect(created.status).toBe(201);
    expect(created.body.data.id).toMatch(/^sub-/);
    expect(created.body.galleryPublished).toBe(false);

    const list = await request(app).get('/api/submissions');
    expect(list.body.data).toEqual([]);
    expect(list.body.count).toBe(1);
    expect(list.body.galleryPublished).toBe(false);
  });

  it('admin tetap melihat semua karya beserta tautan meski galeri publik tersembunyi', async () => {
    const { app, db } = await createTestContext();
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });

    const list = await request(app).get('/api/admin/submissions').set('Cookie', cookie);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({
      id: 'sub-1',
      youtubeId: 'WhWc3b3KhnY',
      githubUrl: 'https://github.com/tim-uji/repo-uji',
      deploymentUrl: 'https://tim-uji.vercel.app',
    });
  });

  it('admin dapat menampilkan & menyembunyikan galeri lewat PATCH/PUT /api/admin/settings/gallery', async () => {
    const { app, db, repo } = await createTestContext();
    const { cookie } = await loginAdmin(app);
    insertSubmission(db, { id: 'sub-1' });
    repo.upsertScore('sub-1', VALID_SCORE_PAYLOAD, 1);

    const initial = await request(app).get('/api/admin/settings/gallery').set('Cookie', cookie);
    expect(initial.status).toBe(200);
    expect(initial.body.data.galleryPublished).toBe(false);

    const invalid = await request(app)
      .patch('/api/admin/settings/gallery')
      .set('Cookie', cookie)
      .send({ enabled: 'bukan-boolean' });
    expect(invalid.status).toBe(422);
    expect(
      db.prepare('SELECT value FROM settings WHERE key = ?').get('public_gallery_enabled').value,
    ).toBe('false');

    const published = await request(app)
      .patch('/api/admin/settings/gallery')
      .set('Cookie', cookie)
      .send({ enabled: true });
    expect(published.status).toBe(200);
    expect(published.body.data.galleryPublished).toBe(true);

    const statusOpen = await request(app).get('/api/status');
    expect(statusOpen.body.data.galleryPublished).toBe(true);

    const listOpen = await request(app).get('/api/submissions');
    expect(listOpen.body.galleryPublished).toBe(true);
    expect(listOpen.body.count).toBe(1);
    expect(listOpen.body.data.map((item) => item.id)).toEqual(['sub-1']);
    expect(listOpen.body.data[0]).toMatchObject({
      members: ['Tim Uji Coba', 'Raka Pratama'],
      githubUrl: 'https://github.com/tim-uji/repo-uji',
      deploymentUrl: 'https://tim-uji.vercel.app',
    });
    expect((await request(app).get('/api/submissions/sub-1')).status).toBe(200);
    expect((await request(app).get('/api/submissions/sub-1/penilaian')).status).toBe(200);
    expect((await request(app).get('/api/scores')).body.data).toHaveLength(1);

    const hidden = await request(app)
      .put('/api/admin/settings/gallery')
      .set('Cookie', cookie)
      .send({ enabled: false });
    expect(hidden.status).toBe(200);
    expect(hidden.body.data.galleryPublished).toBe(false);

    const listHidden = await request(app).get('/api/submissions');
    expect(listHidden.body).toEqual({ data: [], galleryPublished: false, count: 1 });
  });

  it('status galeri bertahan lintas koneksi repository pada database yang sama', async () => {
    const { db, repo } = await createTestContext();
    expect(repo.isPublicGalleryEnabled()).toBe(false);
    expect(repo.setPublicGalleryEnabled(true)).toBe(true);

    const row = db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('public_gallery_enabled');
    expect(row).toEqual({ value: 'true' });
    expect(db.prepare("SELECT COUNT(*) AS total FROM settings WHERE key = 'public_gallery_enabled'").get().total).toBe(1);
  });
});
