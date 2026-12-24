import express from 'express';
import {
  CLEAR_PARTICIPANTS_CONFIRMATION,
  isValidSubmissionId,
  validateSubmissionPayload,
} from '../utils/validation.js';
import { buildAdminLeaderboard, normalizeLeaderboardMode } from '../utils/leaderboard.js';
import { createDisqualificationHandlers } from './disqualification.js';

/**
 * Router internal admin. Seluruh route dilindungi `requireAuth` + `requireAdmin`
 * di level router (`router.use`), sehingga tidak ada endpoint yang bocor tanpa sengaja.
 *
 * @param {{ repo: ReturnType<import('../db/repository.js').createRepository>, requireAuth: import('express').RequestHandler, requireAdmin: import('express').RequestHandler }} deps
 */
export function createAdminRouter({ repo, requireAuth, requireAdmin }) {
  const router = express.Router();
  const { disqualify, reinstate } = createDisqualificationHandlers({ repo });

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

  // --- Pengaturan (galeri & leaderboard publik) ---

  /** Mengubah nilai apa pun menjadi boolean; `null` bila tidak dikenali. */
  function coerceBoolean(raw) {
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'string') {
      const normalized = raw.trim().toLowerCase();
      if (['true', '1', 'on', 'yes'].includes(normalized)) return true;
      if (['false', '0', 'off', 'no'].includes(normalized)) return false;
    }
    return null;
  }

  function parseGalleryEnabled(body) {
    if (!body || typeof body !== 'object') return null;
    return coerceBoolean(
      body.enabled ??
        body.galleryPublished ??
        body.publicGalleryEnabled ??
        body.public_gallery_enabled ??
        body.value,
    );
  }

  function parseLeaderboardEnabled(body) {
    if (!body || typeof body !== 'object') return null;
    return coerceBoolean(
      body.enabled ??
        body.published ??
        body.leaderboardPublished ??
        body.leaderboard_published ??
        body.value,
    );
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

  function updateLeaderboardSetting(req, res) {
    const enabled = parseLeaderboardEnabled(req.body);
    if (enabled === null) {
      return res.status(422).json({
        error:
          'Nilai pengaturan leaderboard tidak valid. Kirim { "enabled": true } atau { "enabled": false }.',
        fieldErrors: { enabled: 'Harus berupa boolean true atau false.' },
      });
    }

    const leaderboardPublished = repo.setLeaderboardPublished(enabled);
    return res.status(200).json({ data: { leaderboardPublished } });
  }

  router.get('/settings/gallery', (req, res) => {
    return res.status(200).json({
      data: { galleryPublished: repo.isPublicGalleryEnabled() },
    });
  });

  router.patch('/settings/gallery', updateGallerySetting);
  router.put('/settings/gallery', updateGallerySetting);

  router.get('/settings/leaderboard', (req, res) => {
    return res.status(200).json({
      data: { leaderboardPublished: repo.isLeaderboardPublished() },
    });
  });

  router.patch('/settings/leaderboard', updateLeaderboardSetting);
  router.put('/settings/leaderboard', updateLeaderboardSetting);

  // --- Leaderboard & rekap hasil peserta (data internal lengkap) ---
  router.get('/leaderboard', (req, res) => {
    const mode = normalizeLeaderboardMode(req.query?.mode);
    const data = buildAdminLeaderboard({
      submissions: repo.listAdminSubmissions(),
      scoreRecords: repo.listAdminScores(),
      mode,
    });
    return res.status(200).json({
      data,
      leaderboardPublished: repo.isLeaderboardPublished(),
    });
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

  // --- Diskualifikasi (DIS) & batalkan diskualifikasi (status, tanpa hapus data) ---
  // Hanya mengubah flag status + jejak audit. Data karya & penilaian TIDAK dihapus.
  router.patch('/submissions/:id/disqualify', disqualify);
  router.post('/submissions/:id/disqualify', disqualify);
  router.patch('/submissions/:id/reinstate', reinstate);
  router.post('/submissions/:id/reinstate', reinstate);

  // --- Operasi massal: hapus seluruh karya peserta beserta penilaiannya ---
  router.delete('/participants', (req, res) => {
    const confirm = req.body && typeof req.body === 'object' ? req.body.confirm : undefined;
    if (confirm !== CLEAR_PARTICIPANTS_CONFIRMATION) {
      return res.status(422).json({
        error: 'Konfirmasi penghapusan tidak cocok.',
        fieldErrors: {
          confirm: `Ketik "${CLEAR_PARTICIPANTS_CONFIRMATION}" untuk mengonfirmasi.`,
        },
      });
    }

    const result = repo.clearParticipants();
    return res.status(200).json({ data: result });
  });

  return router;
}
