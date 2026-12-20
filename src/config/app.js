/**
 * Konfigurasi pusat aplikasi PADECO 2026.
 * Ubah nilai di sini untuk menyesuaikan identitas acara dan tenggat pengumpulan.
 * Data karya, penilaian juri, dan akun admin dikelola backend di folder `server/`.
 */
export const APP_CONFIG = {
  eventName: 'PADECO 2026',
  organizer: 'Fakultas Ilmu Komputer, Universitas Al-Khairiyah',
  theme: 'Generasi Berkarakter, Wujudkan Semangat Lewat Karya Digital',

  /**
   * Batas pengumpulan: 23 Desember 2026, 23:59:59 WIB (UTC+7).
   * Offset `+07:00` ditulis eksplisit agar tidak meleset 7 jam saat server
   * produksi berjalan di UTC. Nilai ini juga menjadi default `SUBMISSION_DEADLINE`
   * di backend (`server/config.js`); saat runtime, status resmi diambil dari
   * `GET /api/status` agar sinkron dengan jam server.
   */
  deadlineIso: '2026-12-23T23:59:59+07:00',
  deadlineLabel: '23 Desember 2026, 23:59 WIB',

  /** Batas jumlah nama yang diproses dari satu kiriman. */
  maxMembers: 12,
};
