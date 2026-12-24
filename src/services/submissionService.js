import { ApiError, apiRequest } from './api';

/**
 * ============================================================================
 *  LAPISAN DATA (API CLIENT)
 * ============================================================================
 *  Seluruh karya dan penilaian juri kini disimpan di backend PADECO 2026
 *  (Express + SQLite) dan diakses lewat endpoint `/api/...`. Tidak ada lagi
 *  data aplikasi yang disimpan di localStorage/sessionStorage.
 *
 *  Kontrak data yang dipakai UI:
 *
 *  Karya:
 *  {
 *    id: string,
 *    members: string[],
 *    institution: string,
 *    youtubeId: string,
 *    youtubeUrl: string,
 *    githubUrl: string | null,   // null untuk karya lama yang belum punya tautan
 *    deploymentUrl: string | null,
 *    isDisqualified: boolean,    // true = berstatus DIS (didiskualifikasi)
 *    createdAt: string,          // ISO-8601
 *    updatedAt?: string | null,  // hanya pada respons admin
 *    disqualifiedReason?: string | null, // hanya pada respons admin (alasan DIS)
 *    disqualifiedAt?: string | null,     // hanya pada respons admin (timestamp DIS)
 *    disqualifiedBy?: number | null      // hanya pada respons admin (id pelaku DIS)
 *  }
 *
 *  Penilaian admin (2 sesi):
 *  {
 *    submissionId: string,
 *    session1: { scores: { liveDemo, functionality, uiux }, note: string, updatedAt: string } | null,
 *    session2: { scores: { liveDemo, functionality, uiux, technical, presentation }, note: string, updatedAt: string } | null,
 *    updatedAt: string | null
 *  }
 *
 *  Endpoint publik hanya mengembalikan skor final Sesi 2 dalam bentuk lama:
 *  { submissionId, scores: { liveDemo, technical, functionality, presentation, uiux }, note, updatedAt }
 *
 *  Validasi penuh (format, rentang nilai, URL YouTube/GitHub/deployment, XSS) dilakukan server.
 *  Error validasi 422 dipetakan ke `SubmissionValidationError` /
 *  `ScoreValidationError` agar formulir bisa menampilkan pesan per kolom.
 * ============================================================================
 */

export class SubmissionValidationError extends Error {
  /**
   * @param {Record<string, string>} fieldErrors
   * @param {string} [message]
   */
  constructor(fieldErrors, message = 'Data karya belum valid.') {
    super(message);
    this.name = 'SubmissionValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export class ScoreValidationError extends Error {
  /**
   * @param {Record<string, string>} fieldErrors
   * @param {string} [message]
   */
  constructor(fieldErrors, message = 'Penilaian belum valid.') {
    super(message);
    this.name = 'ScoreValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export class DisqualificationValidationError extends Error {
  /**
   * @param {Record<string, string>} fieldErrors
   * @param {string} [message]
   */
  constructor(fieldErrors, message = 'Alasan diskualifikasi belum valid.') {
    super(message);
    this.name = 'DisqualificationValidationError';
    this.fieldErrors = fieldErrors;
  }
}

function unwrapData(payload) {
  return payload && typeof payload === 'object' && 'data' in payload ? payload.data : null;
}

function unwrapList(payload) {
  const data = unwrapData(payload);
  return Array.isArray(data) ? data : [];
}

function mapValidationError(error, ValidationErrorClass) {
  if (error instanceof ApiError && error.status === 422 && error.fieldErrors) {
    return new ValidationErrorClass(error.fieldErrors, error.message);
  }
  return error;
}

function submissionPath(id) {
  return `/api/admin/submissions/${encodeURIComponent(String(id ?? ''))}`;
}

// ---------------------------------------------------------------------------
//  Endpoint publik (tanpa login)
// ---------------------------------------------------------------------------

/**
 * Mengambil status galeri publik beserta daftar karyanya (`GET /api/submissions`).
 * Saat galeri disembunyikan, server hanya mengirim `submissions: []` dan
 * `count` (jumlah karya masuk) tanpa data peserta maupun tautan.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ submissions: Array<object>, galleryPublished: boolean, count: number }>}
 */
export async function fetchPublicGallery({ signal } = {}) {
  const payload = await apiRequest('/api/submissions', { signal });
  const data = unwrapData(payload);
  const submissions = Array.isArray(data) ? data : [];
  return {
    submissions,
    galleryPublished: payload?.galleryPublished === true,
    count: Number.isFinite(Number(payload?.count)) ? Number(payload.count) : submissions.length,
  };
}

/**
 * Mengambil karya yang tampil di galeri publik, terbaru lebih dulu.
 * Mengembalikan array kosong saat galeri disembunyikan dari publik.
 * @returns {Promise<Array<object>>}
 */
export async function listSubmissions() {
  const { submissions } = await fetchPublicGallery();
  return submissions;
}

/**
 * Status publik batas pengumpulan karya + status galeri (`GET /api/status`).
 * Dipakai agar tampilan formulir sinkron dengan jam server, bukan hanya jam
 * perangkat peserta.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ isClosed: boolean, deadline: string, deadlineLabel: string, serverTime?: string, galleryPublished?: boolean } | null>}
 */
export async function fetchServerStatus({ signal } = {}) {
  return unwrapData(await apiRequest('/api/status', { signal }));
}

/**
 * Mengirim karya baru dari formulir publik.
 * Setelah batas pengumpulan, server membalas 403 (`SUBMISSION_CLOSED`).
 *
 * @param {{ members: string[] | string, institution: string, youtubeUrl: string, githubUrl: string, deploymentUrl: string }} payload
 * @returns {Promise<object>}
 */
export async function createSubmission(payload) {
  try {
    return unwrapData(
      await apiRequest('/api/submissions', {
        method: 'POST',
        body: payload,
      }),
    );
  } catch (error) {
    throw mapValidationError(error, SubmissionValidationError);
  }
}

/**
 * Daftar seluruh penilaian juri untuk karya yang tampil di galeri publik.
 *
 * @returns {Promise<Array<{ submissionId: string, scores: Record<string, number>, note: string, updatedAt: string }>>}
 */
export async function listScoreRecords() {
  return unwrapList(await apiRequest('/api/scores'));
}

/**
 * Detail penilaian satu karya (publik).
 *
 * @param {string} submissionId
 * @returns {Promise<object | null>}
 */
export async function fetchPublicScore(submissionId) {
  const payload = await apiRequest(
    `/api/submissions/${encodeURIComponent(String(submissionId ?? ''))}/penilaian`,
  );
  return unwrapData(payload);
}

// ---------------------------------------------------------------------------
//  Endpoint admin (wajib cookie sesi admin; 401/403 ditangani pemanggil)
// ---------------------------------------------------------------------------

/**
 * Daftar seluruh karya untuk dashboard admin.
 * @returns {Promise<Array<object>>}
 */
export async function listAdminSubmissions() {
  return unwrapList(await apiRequest('/api/admin/submissions'));
}

/**
 * Daftar seluruh penilaian untuk dashboard admin.
 * @returns {Promise<Array<object>>}
 */
export async function listAdminScoreRecords() {
  return unwrapList(await apiRequest('/api/admin/scores'));
}

/**
 * Status galeri publik untuk dashboard admin (`GET /api/admin/settings/gallery`).
 * @returns {Promise<{ galleryPublished: boolean }>}
 */
export async function fetchGallerySettings() {
  const data = unwrapData(await apiRequest('/api/admin/settings/gallery'));
  return { galleryPublished: data?.galleryPublished === true };
}

/**
 * Menampilkan / menyembunyikan galeri karya publik (khusus admin).
 * @param {boolean} enabled
 * @returns {Promise<{ galleryPublished: boolean }>}
 */
export async function updateGalleryPublished(enabled) {
  const data = unwrapData(
    await apiRequest('/api/admin/settings/gallery', {
      method: 'PATCH',
      body: { enabled: Boolean(enabled) },
    }),
  );
  return { galleryPublished: data?.galleryPublished === true };
}

// ---------------------------------------------------------------------------
//  Leaderboard & rekap hasil peserta
// ---------------------------------------------------------------------------

/**
 * Mengambil data leaderboard lengkap untuk dashboard admin (`GET /api/admin/leaderboard`).
 * Endpoint ini dilindungi JWT admin dan memuat peringkat (dengan tie-breaker
 * deterministik), ringkasan statistik, serta rincian kedua sesi penilaian.
 *
 * @param {{ mode?: 'final' | 'session1', signal?: AbortSignal }} [options]
 * @returns {Promise<{ leaderboard: object | null, leaderboardPublished: boolean }>}
 */
export async function fetchAdminLeaderboard({ mode = 'final', signal } = {}) {
  const payload = await apiRequest(
    `/api/admin/leaderboard?mode=${encodeURIComponent(mode === 'session1' ? 'session1' : 'final')}`,
    { signal },
  );
  return {
    leaderboard: unwrapData(payload),
    leaderboardPublished: payload?.leaderboardPublished === true,
  };
}

/**
 * Status publikasi leaderboard untuk dashboard admin (`GET /api/admin/settings/leaderboard`).
 * @returns {Promise<{ leaderboardPublished: boolean }>}
 */
export async function fetchLeaderboardSettings() {
  const data = unwrapData(await apiRequest('/api/admin/settings/leaderboard'));
  return { leaderboardPublished: data?.leaderboardPublished === true };
}

/**
 * Mempublikasikan / menyembunyikan leaderboard dari publik (khusus admin).
 * @param {boolean} enabled
 * @returns {Promise<{ leaderboardPublished: boolean }>}
 */
export async function updateLeaderboardPublished(enabled) {
  const data = unwrapData(
    await apiRequest('/api/admin/settings/leaderboard', {
      method: 'PATCH',
      body: { enabled: Boolean(enabled) },
    }),
  );
  return { leaderboardPublished: data?.leaderboardPublished === true };
}

/**
 * Leaderboard publik (`GET /api/leaderboard`). Mengembalikan daftar kosong
 * selama admin belum mempublikasikannya; memuat `session1Score`,
 * `session2Score`/`finalScore`, serta `status` (`final` / `session1` / `unscored`)
 * tanpa catatan internal admin. Peserta `DIS` dikembalikan terpisah pada `disqualified`.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ entries: Array<object>, disqualified: Array<object>, leaderboardPublished: boolean }>}
 */
export async function fetchPublicLeaderboard({ signal } = {}) {
  const payload = await apiRequest('/api/leaderboard', { signal });
  return {
    entries: unwrapList(payload),
    disqualified: Array.isArray(payload?.disqualified) ? payload.disqualified : [],
    leaderboardPublished: payload?.leaderboardPublished === true,
  };
}

/**
 * Menambah karya peserta dari dashboard admin.
 *
 * @param {{ members: string[] | string, institution: string, youtubeUrl: string, githubUrl: string, deploymentUrl: string }} payload
 * @returns {Promise<object>}
 */
export async function addAdminSubmission(payload) {
  try {
    return unwrapData(
      await apiRequest('/api/admin/submissions', {
        method: 'POST',
        body: payload,
      }),
    );
  } catch (error) {
    throw mapValidationError(error, SubmissionValidationError);
  }
}

/**
 * Memperbarui karya peserta yang sudah tersimpan (khusus admin).
 *
 * @param {string} id
 * @param {{ members: string[] | string, institution: string, youtubeUrl: string, githubUrl: string, deploymentUrl: string }} payload
 * @returns {Promise<object>}
 */
export async function updateSubmission(id, payload) {
  try {
    return unwrapData(
      await apiRequest(submissionPath(id), {
        method: 'PUT',
        body: payload,
      }),
    );
  } catch (error) {
    throw mapValidationError(error, SubmissionValidationError);
  }
}

/**
 * Menghapus permanen satu karya peserta beserta penilaiannya (khusus admin).
 *
 * @param {string} id
 * @returns {Promise<{ id: string, deleted: boolean }>}
 */
export async function deleteSubmission(id) {
  return unwrapData(await apiRequest(submissionPath(id), { method: 'DELETE' }));
}

/**
 * Menandai karya peserta sebagai **didiskualifikasi (DIS)** (khusus admin).
 * Bersifat status/flag: server HANYA menyimpan `reason` + jejak audit (timestamp
 * & pelaku dari JWT). Data karya & penilaian TIDAK dihapus/diubah.
 *
 * @param {string} id
 * @param {string} reason Alasan diskualifikasi (wajib, minimal beberapa karakter).
 * @returns {Promise<object>} karya admin terbaru (isDisqualified = true)
 */
export async function disqualifySubmission(id, reason) {
  try {
    return unwrapData(
      await apiRequest(`${submissionPath(id)}/disqualify`, {
        method: 'PATCH',
        body: { reason },
      }),
    );
  } catch (error) {
    throw mapValidationError(error, DisqualificationValidationError);
  }
}

/**
 * Membatalkan diskualifikasi (**reinstate**) sehingga peserta kembali berstatus aktif
 * (khusus admin). Hanya membersihkan flag & jejak audit DIS; data lain tetap utuh.
 *
 * @param {string} id
 * @returns {Promise<object>} karya admin terbaru (isDisqualified = false)
 */
export async function reinstateSubmission(id) {
  return unwrapData(await apiRequest(`${submissionPath(id)}/reinstate`, { method: 'PATCH' }));
}

/** Teks konfirmasi yang wajib dikirim untuk menghapus seluruh karya peserta. */
export const CLEAR_PARTICIPANTS_CONFIRMATION = 'HAPUS SEMUA KARYA';

/**
 * Menghapus seluruh karya peserta beserta penilaiannya. Server mewajibkan
 * konfirmasi eksplisit berupa teks `HAPUS SEMUA KARYA` di body permintaan.
 *
 * @returns {Promise<{ removed: number, removedScores: number }>}
 */
export async function clearUserSubmissions() {
  return unwrapData(
    await apiRequest('/api/admin/participants', {
      method: 'DELETE',
      body: { confirm: CLEAR_PARTICIPANTS_CONFIRMATION },
    }),
  );
}

/**
 * Menyimpan (menambah atau memperbarui) penilaian satu karya untuk satu sesi.
 * `POST` untuk penilaian baru, `PUT` untuk mengubah penilaian yang sudah ada.
 * Bentuk respons adalah data penilaian admin (memuat `session1` & `session2`).
 *
 * @param {string} submissionId
 * @param {{ session: 1 | 2, scores: Record<string, number>, note?: string }} payload
 * @param {{ isUpdate?: boolean }} [options]
 * @returns {Promise<object>}
 */
export async function saveScoreRecord(submissionId, payload, { isUpdate = false } = {}) {
  const path = `/api/penilaian/${encodeURIComponent(String(submissionId ?? ''))}`;
  try {
    return unwrapData(
      await apiRequest(path, {
        method: isUpdate ? 'PUT' : 'POST',
        body: payload,
      }),
    );
  } catch (error) {
    throw mapValidationError(error, ScoreValidationError);
  }
}

// ---------------------------------------------------------------------------
//  Utilitas
// ---------------------------------------------------------------------------

/**
 * Mengurutkan karya dari yang terbaru tanpa mengubah array asli.
 * @param {Array<object>} submissions
 * @returns {Array<object>}
 */
export function sortByNewest(submissions) {
  return [...(submissions ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
