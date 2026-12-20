import express from 'express';
import { isValidSubmissionId, validateSubmissionPayload } from '../utils/validation.js';
import { getSubmissionStatus, isSubmissionClosed } from '../utils/deadline.js';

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

  // Status publik batas pengumpulan. Dipakai frontend agar sinkron dengan jam
  // server (bukan hanya jam perangkat peserta) dan tetap dapat dibaca setelah
  // pengumpulan ditutup.
  router.get('/status', (req, res) => {
    return res.status(200).json({ data: getSubmissionStatus(config) });
  });

  // Daftar karya untuk galeri publik (tetap bisa diakses meski pengumpulan ditutup).
  router.get('/submissions', (req, res) => {
    return res.status(200).json({ data: repo.listPublicSubmissions() });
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
    return res.status(201).json({ data: repo.getPublicSubmission(created.id) });
  });

  // Seluruh penilaian untuk karya yang tampil di galeri publik.
  router.get('/scores', (req, res) => {
    return res.status(200).json({ data: repo.listPublicScores() });
  });

  // Detail penilaian satu peserta (publik, hanya bila karyanya tampil).
  router.get('/submissions/:id/penilaian', (req, res) => {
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

  // Detail satu karya publik.
  router.get('/submissions/:id', (req, res) => {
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

  return router;
}
