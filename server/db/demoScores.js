/**
 * Skor dummy untuk sebagian karya contoh agar dashboard admin dan galeri publik
 * langsung memperlihatkan kondisi nyata: ada karya yang sudah dinilai dan ada
 * yang belum. Nilai ini di-seed sebagai skor bawaan (`is_default = 1`) oleh
 * `server/db/seed.js`, dapat ditimpa lewat dashboard admin, dan dipulihkan
 * lewat aksi "Reset Data Server".
 */
export const DEMO_SCORES = [
  {
    submissionId: 'demo-1',
    scores: {
      liveDemo: 92,
      technical: 88,
      functionality: 90,
      presentation: 87,
      uiux: 89,
    },
    note: 'Demo agen AI berjalan mulus tanpa hambatan teknis. Tim menjawab pertanyaan juri dengan sangat meyakinkan dan alur presentasi rapi.',
    updatedAt: '2026-12-20T09:30:00+07:00',
  },
  {
    submissionId: 'demo-2',
    scores: {
      liveDemo: 85,
      technical: 82,
      functionality: 88,
      presentation: 84,
      uiux: 86,
    },
    note: 'Fitur utama lengkap dan stabil. Tingkatkan sedikit lagi penguasaan detail arsitektur saat sesi tanya jawab.',
    updatedAt: '2026-12-20T10:05:00+07:00',
  },
  {
    submissionId: 'demo-3',
    scores: {
      liveDemo: 78,
      technical: 75,
      functionality: 80,
      presentation: 82,
      uiux: 79,
    },
    note: 'Presentasi jelas dan pitch deck menarik. Demonstrasi live masih bisa dibuat lebih terstruktur.',
    updatedAt: '2026-12-20T10:40:00+07:00',
  },
  {
    submissionId: 'demo-4',
    scores: {
      liveDemo: 90,
      technical: 86,
      functionality: 88,
      presentation: 86,
      uiux: 87,
    },
    note: 'Kolaborasi tim terlihat solid. Antarmuka konsisten dan siap digunakan oleh pengguna baru.',
    // Total 437 · rata-rata 87,4
    updatedAt: '2026-12-20T11:15:00+07:00',
  },
];
