import express from 'express';
import { isValidSubmissionId, validateScorePayload } from '../utils/validation.js';

/**
 * Router penilaian 5 kriteria. SELURUH endpoint di sini sensitif sehingga wajib
 * melewati `requireAuth` (JWT valid dari cookie) dan `requireAdmin` (role admin).
 *
 * POST /api/penilaian/:submissionId  → simpan penilaian baru (upsert)
 * PUT  /api/penilaian/:submissionId  → ubah penilaian yang sudah ada (upsert)
 *
 * @param {{ repo: ReturnType<import('../db/repository.js').createRepository>, requireAuth: import('express').RequestHandler, requireAdmin: import('express').RequestHandler }} deps
 */
export function createPenilaianRouter({ repo, requireAuth, requireAdmin }) {
  const router = express.Router();

  function saveScore(req, res) {
    const submissionId = req.params.submissionId;
    if (!isValidSubmissionId(submissionId)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    const submission = repo.getSubmission(submissionId);
    if (!submission) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }

    const { valid, errors, payload } = validateScorePayload(req.body);
    if (!valid) {
      return res.status(422).json({ error: 'Penilaian belum valid.', fieldErrors: errors });
    }

    const saved = repo.upsertScore(submissionId, payload, req.user.id);
    return res.status(200).json({ data: saved });
  }

  router.post('/:submissionId', requireAuth, requireAdmin, saveScore);
  router.put('/:submissionId', requireAuth, requireAdmin, saveScore);

  return router;
}
