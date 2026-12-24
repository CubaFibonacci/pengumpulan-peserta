import express from 'express';
import { isValidSubmissionId, validateSubmissionPayload } from '../utils/validation.js';
import { getSubmissionStatus, isSubmissionClosed } from '../utils/deadline.js';
import {
  buildPublicDisqualifiedEntries,
  buildPublicLeaderboard,
} from '../utils/leaderboard.js';

/**
 * Router publik (tanpa login). Hanya mengembalikan data yang aman untuk publik:
 * kolom publik karya & penilaian tanpa kolom internal admin.
 *
 * @param {{
 *   repo: ReturnType<import('../db/repository.js').createRepository>,
 *   config: ReturnType<import('../config.js').loadConfig>,
 * }} deps
 */
export function createPublicRouter({ repo, config }) {
  const router = express.Router();

  // Status publik batas pengumpulan + status galeri. Dipakai frontend agar
  // sinkron dengan jam server (bukan hanya jam perangkat peserta) dan tetap
  // dapat dibaca setelah pengumpulan ditutup.
  router.get('/status', (req, res) => {
    return res.status(200).json({
      data: {
        ...getSubmissionStatus(config),
        galleryPublished: repo.isPublicGalleryEnabled(),
        leaderboardPublished: repo.isLeaderboardPublished(),
      },
    });
  });

  // Daftar karya untuk galeri publik. Selama `public_gallery_enabled` bernilai
  // 'false', daftar karya (nama, link YouTube/GitHub/deployment) tidak pernah
  // dikirim ke publik — hanya jumlah karya masuk yang dikembalikan.
  router.get('/submissions', (req, res) => {
    const galleryPublished = repo.isPublicGalleryEnabled();
    if (!galleryPublished) {
      return res.status(200).json({
        data: [],
        galleryPublished: false,
        count: repo.countSubmissions(),
      });
    }

    const items = repo.listPublicSubmissions();
    return res.status(200).json({
      data: items,
      galleryPublished: true,
      count: items.length,
    });
  });

  // Kirim karya baru dari formulir publik. Setelah batas waktu, pengumpulan
  // otomatis ditutup: tolak dengan 403 dan pesan yang jelas.
  router.post('/submissions', (req, res) => {
    if (isSubmissionClosed(config.submissionDeadline)) {
      return res.status(403).json({
        error: `Pengumpulan karya PADECO 2026 telah ditutup pada ${config.submissionDeadlineLabel}.`,
        code: 'SUBMISSION_CLOSED',
        isClosed: true,
        deadline: config.submissionDeadline,
        deadlineLabel: config.submissionDeadlineLabel,
      });
    }

    const { valid, errors, record } = validateSubmissionPayload(req.body);
    if (!valid) {
      return res.status(422).json({ error: 'Data karya belum valid.', fieldErrors: errors });
    }

    const created = repo.createSubmission(record);
    // Kembalikan bentuk publik yang bersih (tanpa flag internal admin).
    return res.status(201).json({
      data: repo.getPublicSubmission(created.id),
      galleryPublished: repo.isPublicGalleryEnabled(),
    });
  });

  // Seluruh penilaian untuk karya yang tampil di galeri publik. Saat galeri
  // disembunyikan, penilaian juga tidak dikirim ke publik.
  router.get('/scores', (req, res) => {
    const galleryPublished = repo.isPublicGalleryEnabled();
    if (!galleryPublished) {
      return res.status(200).json({ data: [], galleryPublished: false });
    }
    return res.status(200).json({ data: repo.listPublicScores(), galleryPublished: true });
  });

  // Detail penilaian satu peserta (publik, hanya bila karyanya tampil).
  router.get('/submissions/:id/penilaian', (req, res) => {
    if (!repo.isPublicGalleryEnabled()) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    const submission = repo.getPublicSubmission(id);
    if (!submission) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    return res.status(200).json({ data: repo.getPublicScore(id) });
  });

  // Detail satu karya publik (hanya tersedia bila galeri sudah dipublikasikan).
  router.get('/submissions/:id', (req, res) => {
    if (!repo.isPublicGalleryEnabled()) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    const submission = repo.getPublicSubmission(id);
    if (!submission) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    return res.status(200).json({ data: submission });
  });

  // Leaderboard publik (rekap hasil peserta). Hanya tersedia setelah admin
  // mempublikasikannya (`leaderboard_published` = true). Sebelum itu,
  // endpoint ini tidak mengirim peringkat/nama peserta apa pun.
  // Menyertakan `session1Score` (skala 0–100), `session2Score`/`finalScore`,
  // dan `status` (`final` / `session1` / `unscored`); catatan Sesi 1 bersifat
  // internal admin dan tidak pernah dikirim ke publik. Peserta DIS dikembalikan
  // terpisah pada field `disqualified` agar tidak memengaruhi peringkat aktif.
  router.get('/leaderboard', (req, res) => {
    const leaderboardPublished = repo.isLeaderboardPublished();
    if (!leaderboardPublished) {
      return res.status(200).json({ data: [], leaderboardPublished: false });
    }

    const submissions = repo.listPublicSubmissions();
    const entries = buildPublicLeaderboard({
      submissions,
      publicScores: repo.listPublicScoreDetails(),
    });
    const disqualified = buildPublicDisqualifiedEntries({ submissions });
    return res.status(200).json({ data: entries, disqualified, leaderboardPublished: true });
  });

  return router;
}
