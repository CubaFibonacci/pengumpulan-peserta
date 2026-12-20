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
    if (existing.isDemo) {
      return res
        .status(400)
        .json({ error: 'Karya contoh tidak dapat diedit. Sembunyikan atau tampilkan kembali lewat daftar karya.' });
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
    if (existing.isDemo) {
      return res
        .status(400)
        .json({ error: 'Karya contoh tidak dapat dihapus permanen. Gunakan opsi Sembunyikan.' });
    }

    repo.deleteSubmission(id);
    return res.status(200).json({ data: { id, deleted: true } });
  });

  // --- Sembunyikan / tampilkan kembali karya contoh ---
  router.post('/submissions/:id/hide', (req, res) => {
    const id = req.params.id;
    const existing = isValidSubmissionId(id) ? repo.getSubmission(id) : null;
    if (!existing) {
      return res.status(404).json({ error: 'Karya tidak ditemukan.' });
    }
    if (!existing.isDemo) {
      return res.status(400).json({ error: 'Hanya karya contoh yang dapat disembunyikan.' });
    }

    if (!existing.isHidden) repo.setSubmissionHidden(id, true);
    return res.status(200).json({ data: { id, hidden: true } });
  });

  router.post('/submissions/:id/restore', (req, res) => {
    const id = req.params.id;
    const existing = isValidSubmissionId(id) ? repo.getSubmission(id) : null;
    if (!existing) {
      return res.status(404).json({ error: 'Karya contoh tidak ditemukan.' });
    }
    if (!existing.isDemo) {
      return res.status(400).json({ error: 'Hanya karya contoh yang dapat ditampilkan kembali.' });
    }

    if (existing.isHidden) repo.setSubmissionHidden(id, false);
    return res.status(200).json({ data: { id, hidden: false } });
  });

  router.post('/demo/restore-all', (req, res) => {
    const restored = repo.restoreAllDemos();
    return res.status(200).json({ data: { restored } });
  });

  // --- Operasi massal ---
  router.delete('/participants', (req, res) => {
    const result = repo.clearParticipants();
    return res.status(200).json({ data: result });
  });

  router.post('/reset', (req, res) => {
    const result = repo.resetAll();
    return res.status(200).json({ data: result });
  });

  return router;
}
