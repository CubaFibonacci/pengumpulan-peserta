import express from 'express';
import {
  isValidSubmissionId,
  validateScorePayload,
  validateSessionScorePayload,
} from '../utils/validation.js';

/**
 * Router penilaian 2 sesi (Sesi 1 Kurasi & Sesi 2 Final). SELURUH endpoint di
 * sini sensitif sehingga wajib melewati `requireAuth` (JWT valid dari cookie)
 * dan `requireAdmin` (role admin).
 *
 * Body baru: `{ session: 1 | 2, scores, note }`. Payload lama 5 kriteria tanpa
 * `session` tetap diterima dan diperlakukan sebagai Sesi 2 (kompatibel mundur).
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

    const hasSessionField = Boolean(
      req.body &&
        typeof req.body === 'object' &&
        !Array.isArray(req.body) &&
        Object.prototype.hasOwnProperty.call(req.body, 'session') &&
        req.body.session !== undefined,
    );

    if (hasSessionField) {
      const { valid, errors, payload } = validateSessionScorePayload(req.body);
      if (!valid) {
        return res.status(422).json({ error: 'Penilaian belum valid.', fieldErrors: errors });
      }

      const saved = repo.upsertSessionScore(
        submissionId,
        payload.session,
        { scores: payload.scores, note: payload.note },
        req.user.id,
      );
      return res.status(200).json({ data: saved });
    }

    // Kompatibilitas mundur: payload 5 kriteria tanpa `session` = Sesi 2 (final).
    const { valid, errors, payload } = validateScorePayload(req.body);
    if (!valid) {
      return res.status(422).json({ error: 'Penilaian belum valid.', fieldErrors: errors });
    }

    const saved = repo.upsertSessionScore(submissionId, 2, payload, req.user.id);
    return res.status(200).json({ data: saved });
  }

  router.post('/:submissionId', requireAuth, requireAdmin, saveScore);
  router.put('/:submissionId', requireAuth, requireAdmin, saveScore);

  return router;
}
