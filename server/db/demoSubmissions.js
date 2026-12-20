/**
 * Data contoh (dummy) agar galeri langsung terlihat hidup saat pertama dibuka.
 * Semua entri ditandai `isDemo: true` sehingga tampil dengan label "Contoh".
 *
 * Video yang dipakai adalah film pendek/terbuka berlisensi bebas dari Blender
 * Foundation & kreator lain — hanya sebagai placeholder pratinjau.
 * Data ini berada di folder `server/` agar proses seed mandiri dan tidak
 * bergantung pada folder frontend `src/`. `server/db/seed.js` memuat file ini
 * secara dinamis hanya ketika `SEED_DEMO_DATA=true`; menonaktifkannya dilakukan
 * lewat env tersebut.
 */
export const DEMO_SUBMISSIONS = [
  {
    id: 'demo-1',
    members: ['Tim Nusantara Creative', 'Raka Pratama', 'Salsabila Putri'],
    institution: 'SMAN 1 Cilegon',
    youtubeId: 'WhWc3b3KhnY',
    youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
    createdAt: '2026-12-19T19:42:00+07:00',
    isDemo: true,
  },
  {
    id: 'demo-2',
    members: ['Aisyah Nur Fadhilah', 'Muhammad Fikri Ramadhan'],
    institution: 'MAN 2 Serang',
    youtubeId: 'UXqq0ZvbOnk',
    youtubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
    createdAt: '2026-12-19T10:15:00+07:00',
    isDemo: true,
  },
  {
    id: 'demo-3',
    members: ['Dewi Lestari Anjani'],
    institution: 'Universitas Al-Khairiyah',
    youtubeId: 'LXb3EKWsInQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    createdAt: '2026-12-18T20:08:00+07:00',
    isDemo: true,
  },
  {
    id: 'demo-4',
    members: ['Tim Kreasi 24', 'Bagas Saputra', 'Nadia Rahmawati', 'Yoga Pratama'],
    institution: 'SMK Negeri 1 Cilegon',
    youtubeId: 'R6MlUcmOul8',
    youtubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    createdAt: '2026-12-18T15:30:00+07:00',
    isDemo: true,
  },
  {
    id: 'demo-5',
    members: ['Tim Pena Digital', 'Intan Permata Sari', 'Farhan Maulana'],
    institution: 'SMA Negeri 2 Pandeglang',
    youtubeId: 'Y-rmzh0PI3c',
    youtubeUrl: 'https://www.youtube.com/watch?v=Y-rmzh0PI3c',
    createdAt: '2026-12-18T09:05:00+07:00',
    isDemo: true,
  },
  {
    id: 'demo-6',
    members: ['Rizky Aditya Pratama'],
    institution: 'Universitas Sultan Ageng Tirtayasa',
    youtubeId: 'aqz-KE-bpKQ',
    youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    createdAt: '2026-12-17T21:20:00+07:00',
    isDemo: true,
  },
];
