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

  // --- Pengaturan galeri publik ---
  function parseGalleryEnabled(body) {
    const raw =
      body && typeof body === 'object'
        ? (body.enabled ??
          body.galleryPublished ??
          body.publicGalleryEnabled ??
          body.public_gallery_enabled ??
          body.value)
        : undefined;

    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'string') {
      const normalized = raw.trim().toLowerCase();
      if (['true', '1', 'on', 'yes'].includes(normalized)) return true;
      if (['false', '0', 'off', 'no'].includes(normalized)) return false;
    }
    return null;
  }

  function updateGallerySetting(req, res) {
    const enabled = parseGalleryEnabled(req.body);
    if (enabled === null) {
      return res.status(422).json({
        error: 'Nilai pengaturan galeri tidak valid. Kirim { "enabled": true } atau { "enabled": false }.',
        fieldErrors: { enabled: 'Harus berupa boolean true atau false.' },
      });
    }

    const galleryPublished = repo.setPublicGalleryEnabled(enabled);
    return res.status(200).json({ data: { galleryPublished } });
  }

  router.get('/settings/gallery', (req, res) => {
    return res.status(200).json({
      data: { galleryPublished: repo.isPublicGalleryEnabled() },
    });
  });

  router.patch('/settings/gallery', updateGallerySetting);
  router.put('/settings/gallery', updateGallerySetting);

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
