/**
 * ============================================================================
 *  DISKUALIFIKASI (DIS) — konstanta label & alasan
 * ============================================================================
 *  Modul murni (tanpa komponen) agar konstan dapat dibagikan ke banyak file
 *  tanpa melanggar aturan react-refresh (hanya ekspor komponen di file .jsx).
 * ============================================================================
 */

/** Label status DIS yang dipakai lintas tampilan & ekspor. */
export const DISQUALIFICATION_LABEL = 'DIDISKUALIFIKASI (DIS)';
export const DISQUALIFICATION_SHORT_LABEL = 'DIS';

/** Panjang alasan diskualifikasi (selaras dengan validasi server). */
export const DISQUALIFY_REASON_MIN_LENGTH = 10;
export const DISQUALIFY_REASON_MAX_LENGTH = 500;

/**
 * Isian cepat (quick-fill) alasan diskualifikasi yang sering dipakai panitia.
 * Opsional — admin tetap dapat menulis alasan sendiri.
 */
export const DISQUALIFY_QUICK_REASONS = [
  'Pelanggaran aturan periode pengerjaan 17–23 Desember 2026 (karya dikerjakan di luar rentang waktu resmi).',
  'Karya terindikasi plagiat / tidak orisinal (menjiplak karya pihak lain).',
  'Karya tidak sesuai ketentuan lomba PADECO 2026 (mis. tanpa demonstrasi live yang sah).',
  'Terbukti memanipulasi data, penilaian, atau identitas peserta.',
];
