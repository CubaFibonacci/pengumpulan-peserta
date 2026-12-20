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
 *    createdAt: string,          // ISO-8601
 *    updatedAt?: string | null   // hanya pada respons admin
 *  }
 *
 *  Penilaian:
 *  {
 *    submissionId: string,
 *    scores: { liveDemo, technical, functionality, presentation, uiux }, // 0–100
 *    note: string,
 *    updatedAt: string           // ISO-8601
 *  }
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
 * Mengambil karya yang tampil di galeri publik, terbaru lebih dulu.
 * @returns {Promise<Array<object>>}
 */
export async function listSubmissions() {
  return unwrapList(await apiRequest('/api/submissions'));
}

/**
 * Status publik batas pengumpulan karya (`GET /api/status`).
 * Dipakai agar tampilan formulir sinkron dengan jam server, bukan hanya jam
 * perangkat peserta.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ isClosed: boolean, deadline: string, deadlineLabel: string, serverTime?: string } | null>}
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
 * Menghapus seluruh karya peserta beserta penilaiannya.
 *
 * @returns {Promise<{ removed: number, removedScores: number }>}
 */
export async function clearUserSubmissions() {
  return unwrapData(await apiRequest('/api/admin/participants', { method: 'DELETE' }));
}

/**
 * Menyimpan (menambah atau memperbarui) penilaian satu karya.
 * `POST` untuk penilaian baru, `PUT` untuk mengubah penilaian yang sudah ada.
 *
 * @param {string} submissionId
 * @param {{ scores: Record<string, number>, note?: string }} payload
 * @param {{ isUpdate?: boolean }} [options]
 * @returns {Promise<{ submissionId: string, scores: Record<string, number>, note: string, updatedAt: string }>}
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
