import express from 'express';
import { isValidSubmissionId, validateSubmissionPayload } from '../utils/validation.js';

/**
 * Router publik (tanpa login). Hanya mengembalikan data yang aman untuk publik:
 * karya yang tidak disembunyikan, tanpa kolom internal, dan skor untuk karya tampil.
 *
 * @param {{ repo: ReturnType<import('../db/repository.js').createRepository> }} deps
 */
export function createPublicRouter({ repo }) {
  const router = express.Router();

  // Daftar karya untuk galeri publik.
  router.get('/submissions', (req, res) => {
    return res.status(200).json({ data: repo.listPublicSubmissions() });
  });

  // Kirim karya baru dari formulir publik.
  router.post('/submissions', (req, res) => {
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
