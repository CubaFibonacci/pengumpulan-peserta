import { isValidSubmissionId, validateDisqualifyPayload } from '../utils/validation.js';

/**
 * Handler bersama untuk aksi Diskualifikasi (DIS) & Batalkan Diskualifikasi.
 *
 * Prinsip anti-destruktif: kedua aksi HANYA mengubah flag status + menyimpan
 * jejak audit (`disqualified*`) di tabel `submissions`. Tidak ada `DELETE`,
 * `TRUNCATE`, atau penimpaan data peserta/penilaian.
 *
 * Dipakai dua kali agar memenuhi jalur yang diminta:
 * - di router admin (`/api/admin/submissions/:id/...`), dan
 * - sebagai alias pada app level (`/api/submissions/:id/...`).
 * Keduanya dilindungi `requireAuth` + `requireAdmin`.
 *
 * @param {{ repo: ReturnType<import('../db/repository.js').createRepository> }} deps
 */
export function createDisqualificationHandlers({ repo }) {
  /** PATCH/POST :id/disqualify — tandai peserta sebagai didiskualifikasi (DIS). */
  function disqualify(req, res) {
    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    const existing = repo.getSubmission(id);
    if (!existing) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    if (existing.isDisqualified) {
      return res.status(409).json({
        error: 'Peserta sudah berstatus didiskualifikasi (DIS).',
        data: existing,
      });
    }

    const { valid, errors, reason } = validateDisqualifyPayload(req.body);
    if (!valid) {
      return res.status(422).json({ error: 'Alasan diskualifikasi belum valid.', fieldErrors: errors });
    }

    const result = repo.disqualifySubmission(id, { reason, by: req.user?.id ?? null });
    return res.status(200).json({ data: result.submission });
  }

  /** PATCH/POST :id/reinstate — batalkan diskualifikasi, kembalikan status aktif. */
  function reinstate(req, res) {
    const id = req.params.id;
    if (!isValidSubmissionId(id)) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    const existing = repo.getSubmission(id);
    if (!existing) {
      return res.status(404).json({ error: 'Karya tidak ditemukan. Mungkin sudah dihapus.' });
    }

    if (!existing.isDisqualified) {
      return res.status(409).json({
        error: 'Peserta tidak sedang berstatus didiskualifikasi.',
        data: existing,
      });
    }

    const result = repo.reinstateSubmission(id);
    return res.status(200).json({ data: result.submission });
  }

  return { disqualify, reinstate };
}
