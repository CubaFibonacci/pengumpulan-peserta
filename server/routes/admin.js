import express from 'express';
import { isValidSubmissionId, validateSubmissionPayload } from '../utils/validation.js';

/**
 * Router internal admin. Seluruh route dilindungi `requireAuth` + `requireAdmin`
 * di level router (`router.use`), sehingga tidak ada endpoint yang bocor tanpa sengaja.
 *
 * @param {{ repo: ReturnType<import('../db/repository.js').createRepository>, requireAuth: import('express').RequestHandler, requireAdmin: import('express').RequestHandler }} deps
 */
export function createAdminRouter({ repo, requireAuth, requireAdmin }) {
  const router = express.Router();

  // --------------------------------------------------------------------------
  //  SEMUA route di bawah ini wajib login sebagai admin.
  // --------------------------------------------------------------------------
  router.use(requireAuth, requireAdmin);

  // --- Data internal (baca) ---
  router.get('/submissions', (req, res) => {
    return res.status(200).json({ data: repo.listAdminSubmissions() });
  });

  router.get('/scores', (req, res) => {
    return res.status(200).json({ data: repo.listAdminScores() });
  });

  router.get('/users', (req, res) => {
    return res.status(200).json({ data: repo.listUsers() });
  });

  // --- Tambah / edit / hapus karya peserta ---
  router.post('/submissions', (req, res) => {
    const { valid, errors, record } = validateSubmissionPayload(req.body);
    if (!valid) {
      return res.status(422).json({ error: 'Data karya belum valid.', fieldErrors: errors });
    }
    const created = repo.createSubmission(record);
    return res.status(201).json({ data: created });
  });

  router.put('/submissions/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    const existing = repo.getSubmission(id);
    if (!existing) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    const { valid, errors, record } = validateSubmissionPayload(req.body);
    if (!valid) {
      return res.status(422).json({ error: 'Data karya belum valid.', fieldErrors: errors });
    }

    const updated = repo.updateSubmission(id, record);
    return res.status(200).json({ data: updated });
  });

  router.delete('/submissions/:id', (req, res) => {
    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    const existing = repo.getSubmission(id);
    if (!existing) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    repo.deleteSubmission(id);
    return res.status(200).json({ data: { id, deleted: true } });
  });

  // --- Operasi massal: hapus seluruh karya peserta beserta penilaiannya ---
  router.delete('/participants', (req, res) => {
    const result = repo.clearParticipants();
    return res.status(200).json({ data: result });
  });

  return router;
}
