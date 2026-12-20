/**
 * Utilitas batas waktu (deadline) pengumpulan karya PADECO 2026.
 *
 * Deadline disimpan sebagai string ISO-8601 dengan offset WIB eksplisit
 * (`+07:00`). Offset ini wajib ditulis karena server produksi (mis. Railway)
 * berjalan di UTC — tanpa offset, penutupan otomatis akan meleset 7 jam.
 */

/** Batas pengumpulan bawaan: 23 Desember 2026 pukul 23:59:59 WIB (UTC+7). */
export const DEFAULT_SUBMISSION_DEADLINE = '2026-12-23T23:59:59+07:00';

const WIB_TIME_ZONE = 'Asia/Jakarta';
const WIB_DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  timeZone: WIB_TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const WIB_TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  timeZone: WIB_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Mengubah string deadline menjadi label bahasa Indonesia dalam WIB,
 * mis. `"23 Desember 2026 pukul 23:59 WIB"`.
 *
 * @param {string} deadlineIso
 * @returns {string}
 */
export function formatDeadlineLabel(deadlineIso) {
  const time = new Date(deadlineIso).getTime();
  if (!Number.isFinite(time)) return String(deadlineIso ?? '');
  const date = WIB_DATE_FORMATTER.format(time);
  const clock = WIB_TIME_FORMATTER.format(time).replace(/\./g, ':');
  return `${date} pukul ${clock} WIB`;
}

/**
 * True bila waktu saat ini sudah melewati batas pengumpulan.
 *
 * @param {string} deadlineIso
 * @param {number} [now] epoch milidetik (opsional, dipakai pengujian)
 * @returns {boolean}
 */
export function isSubmissionClosed(deadlineIso, now = Date.now()) {
  const deadline = new Date(deadlineIso).getTime();
  if (!Number.isFinite(deadline)) return false;
  return now > deadline;
}

/**
 * Status publik batas pengumpulan (respons `GET /api/status`).
 *
 * @param {{ submissionDeadline: string, submissionDeadlineLabel: string }} config
 * @param {number} [now] epoch milidetik (opsional, dipakai pengujian)
 * @returns {{ isClosed: boolean, deadline: string, deadlineLabel: string, serverTime: string }}
 */
export function getSubmissionStatus(config, now = Date.now()) {
  return {
    isClosed: isSubmissionClosed(config.submissionDeadline, now),
    deadline: config.submissionDeadline,
    deadlineLabel: config.submissionDeadlineLabel,
    serverTime: new Date(now).toISOString(),
  };
}
