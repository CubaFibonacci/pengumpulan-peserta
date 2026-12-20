# PADECO 2026 — Portal Pengumpulan Karya

Portal pengumpulan karya digital untuk **PADECO (Pagelaran Design & Code) 2026**, kompetisi teknologi dan kreativitas digital yang diselenggarakan oleh **Program Studi Teknik Informatika, Fakultas Ilmu Komputer, Universitas Al-Khairiyah**, dengan tema _"Generasi Berkarakter, Wujudkan Semangat Lewat Karya Digital"_ dan batas pengumpulan **23 Desember 2026 pukul 23.59 WIB**.

Portal ini merupakan versi ringkas pengumpulan karya berbasis tautan video: peserta cukup mengisi tiga kolom — nama tim/anggota, asal sekolah/instansi, dan tautan video YouTube — lalu karyanya langsung tampil di galeri publik. Setiap kartu karya dapat dibuka menjadi **modal detail peserta** berisi pemutar video, identitas tim, status penilaian juri, rincian skor lima kriteria, catatan juri, serta tombol **Salin Tautan** ke tautan langsung `#peserta-slug`. Tampilan menggunakan palet navy (`#0A1D4B`) dan krem (`#F5F3EC`), logo resmi PADECO, serta tipografi Plus Jakarta Sans.

Tersedia juga **Dashboard Admin** di `/admin` (atau `#/admin`) untuk memantau statistik, mengelola karya, memberi **penilaian juri** (skor 0–100 untuk lima kriteria), dan mengekspor data — lihat [Dashboard Admin](#dashboard-admin).

> **Status penyimpanan & keamanan:** data karya, penilaian juri, dan akun admin disimpan di **database SQLite di server** (folder `server/`, basis data `data/padeco.db`) dan diakses melalui REST API Express di `/api`. Login admin diverifikasi sepenuhnya di backend menggunakan **password hash bcrypt** dan sesi **JWT di cookie HttpOnly** — tidak ada token di `localStorage`/`sessionStorage`, tidak ada sandi atau pengecekan hak akses di kode frontend. Lihat [Alur Data & API](#alur-data--api) dan [Keamanan & Catatan Produksi](#keamanan--catatan-produksi).

---

## Daftar Isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Menjalankan Proyek](#menjalankan-proyek)
- [Struktur Folder](#struktur-folder)
- [Konfigurasi Acara](#konfigurasi-acara)
- [Konfigurasi Server (.env)](#konfigurasi-server-env)
- [Data Contoh (Dummy)](#data-contoh-dummy)
- [Alur Data & API](#alur-data--api)
- [Dashboard Admin](#dashboard-admin)
  - [Akses & Login Admin](#akses--login-admin)
  - [Fitur Dashboard](#fitur-dashboard)
  - [Penilaian Karya (Juri)](#penilaian-karya-juri)
  - [Operasi Data Admin](#operasi-data-admin)
  - [Perilaku & Batasan Dashboard](#perilaku--batasan-dashboard)
- [Keamanan & Catatan Produksi](#keamanan--catatan-produksi)
- [Deploy](#deploy)
- [Kredit & Lisensi](#kredit--lisensi)

---

## Fitur

### Halaman & Navigasi
- **Header sticky** dengan logo PADECO, navigasi utama (Beranda, Kumpulkan Karya, Galeri Karya) yang menandai bagian aktif saat menggulir, tombol CTA, dan progress bar gulir.
- **Topbar informasi** acara, penyelenggara, dan batas pengumpulan.
- **Menu seluler** dengan backdrop, animasi halus, tutup lewat tombol, backdrop, tautan, atau tombol `Esc`.
- **Hero** dengan judul "Pengumpulan Karya Lomba Padeco", dua tombol pintasan (**Kumpulkan Karya** dan **Lihat Karya Peserta**), hitung mundur real-time menuju tenggat, serta kolase visual interaktif (efek parallax pointer, kartu video unggulan, dan statistik langsung).
- **Skip link** "Langsung ke konten utama" dan fokus keyboard yang terlihat jelas.

### Formulir Pengumpulan Karya
- Tiga kolom wajib:
  1. **Nama Anggota / Tim** — textarea yang langsung memecah nama berdasarkan baris baru, koma, atau titik koma; menampilkan chip nama yang dikenali; nama pertama (mis. nama tim) menjadi judul kartu, sisanya menjadi daftar anggota di bawahnya.
  2. **Asal Sekolah / Instansi**.
  3. **Link YouTube Karya**.
- **Validasi YouTube real-time**: menerima format `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `/embed/`, `/live/`, `m.youtube.com`, dan tautan tanpa `https://`. Menolak domain lain, playlist, ID tidak valid, spasi, dan skema berbahaya. URL dinormalkan menjadi `https://www.youtube.com/watch?v=VIDEO_ID`.
- **Pratinjau thumbnail** video otomatis saat tautan valid.
- Pesan error per kolom (bahasa Indonesia), fokus otomatis ke kolom tidak valid pertama, status tombol "Mengirim..." + spinner saat proses kirim.
- Validasi yang sama dijalankan ulang di server (`POST /api/submissions`); error validasi server (422) dipetakan kembali ke kolom terkait.
- Setelah berhasil: formulir direset, **toast** "Karya berhasil dikirim!" muncul dengan tombol **Lihat karya** yang menggulir dan menyorot kartu baru di galeri (filter galeri direset).

### Galeri Karya Peserta
- **Pencarian** berdasarkan nama anggota, nama tim, atau asal sekolah/instansi (tidak peka huruf besar/kecil dan diakritik).
- **Pengurutan**: Terbaru, Terlama, Nama A–Z.
- **Mode tampilan** kartu (grid) dan daftar (list).
- **Modal detail peserta** (tanpa rute baru): klik thumbnail, nama peserta, atau tombol **Detail** pada kartu — baik di mode kartu maupun daftar — untuk membuka dialog berisi identitas tim, pemutar video `youtube-nocookie.com` (tanpa autoplay) + tombol **Buka di YouTube**, status penilaian, rincian skor, catatan juri, dan tombol **Salin Tautan**.
- **Status penilaian publik**: karya yang sudah dinilai menampilkan **chip rata-rata skor** di pojok kanan atas kartu (warna mengikuti rentang nilai) dan modal berisi ringkasan **Total Skor / 500**, **Rata-rata Nilai / 100**, lima bar kriteria (`role="progressbar"`), waktu penilaian, serta catatan juri bila diisi. Karya yang belum dinilai menampilkan panel informasi **Belum Dinilai** di modal.
- **Tautan langsung peserta**: saat modal terbuka, URL diperbarui menjadi `#peserta-<slug>` (mis. `#peserta-tim-nusantara-creative`) tanpa menambah riwayat browser. Membuka atau menempel URL tersebut akan otomatis membuka modal peserta yang cocok setelah data selesai dimuat (fallback `#peserta-<id>` didukung); hash yang tidak dikenal atau karya tersembunyi tidak membuka modal. Menutup modal (tombol X, `Tutup`, klik backdrop, atau `Esc`) menghapus hash peserta, dan perubahan hash saat halaman terbuka langsung diikuti.
- Modal detail mendukung **kunci fokus**, mengembalikan fokus ke tombol pemicu, mengunci scroll halaman, dan beranimasi halus saat dibuka/ditutup (menghormati `prefers-reduced-motion`).
- Setiap kartu memiliki tautan **YouTube** yang membuka video di tab baru (`rel="noopener noreferrer"`).
- Badge **Contoh** untuk karya dummy, badge **Baru** untuk karya asli yang dikirim dalam 24 jam terakhir.
- State lengkap: **loading skeleton**, **kosong** (belum ada karya), **tidak ditemukan** (pencarian kosong), dan **gagal memuat** (dengan tombol coba lagi).
- Thumbnail memakai fallback berlapis: `maxresdefault.jpg` → `hqdefault.jpg` → kartu gradien bermerek PADECO bila video tidak dapat diakses.

### Penyimpanan & Responsivitas
- Data karya dan penilaian berasal dari **server** (`GET /api/submissions` dan `GET /api/scores`) sehingga semua pengunjung dan perangkat melihat data yang sama.
- Statistik di hero dan galeri (jumlah karya, institusi, nama terdaftar) diperbarui otomatis mengikuti data server.
- Responsif untuk ponsel (mulai 320 px), tablet, dan desktop; mendukung `prefers-reduced-motion`.

### Dashboard Admin (ringkas)
- Dibuka lewat `/admin`, `#/admin`, atau tautan halus **Admin** di bagian bawah footer.
- **Login server-side**: username/email + password diverifikasi backend, sesi berupa **JWT di cookie HttpOnly** (tidak dapat dibaca JavaScript), berlaku 8 jam (dapat diatur), dan dicek ulang lewat `GET /api/auth/me` setiap halaman dimuat.
- **Ringkasan**: empat kartu statistik penilaian (**Total Karya Masuk**, **Sudah Dinilai**, **Belum Dinilai**, **Rata-rata Skor Keseluruhan**), banner dengan pintasan **Beri Penilaian**, grafik pengumpulan 7 hari (WIB), lima institusi terbanyak, lima karya terbaru, dan hitung mundur tenggat.
- **Karya Peserta**: tab sumber (Semua Tampil, Karya Peserta, Contoh, Disembunyikan), pencarian, pengurutan, pagination, pratinjau video, tambah/edit/hapus kiriman peserta, sembunyikan/tampilkan karya contoh, ekspor CSV.
- **Penilaian**: papan peringkat karya dengan pencarian, filter status, pengurutan, statistik penilaian, serta modal pemberian skor lima kriteria (0–100) dengan total dan rata-rata real-time.
- **Pengaturan**: informasi acara, info akun & keamanan sesi, ekspor JSON (termasuk penilaian juri)/CSV, tampilkan kembali semua karya contoh, hapus semua karya peserta beserta penilaiannya, reset data server (termasuk mengembalikan skor bawaan karya contoh).
- **Toast** untuk umpan balik aksi: masuk, keluar, simpan/perbarui penilaian, kelola karya, ekspor, dan reset.
- Rincian lengkap ada di [Dashboard Admin](#dashboard-admin).

---

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| UI | React 19 |
| Build tool | Vite 8 (dev server mem-proxy `/api` ke backend Express) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + CSS kustom di `src/index.css` & `src/admin/*.css` |
| Ikon | `lucide-react` + ikon SVG kustom di `src/components/BrandIcons.jsx` |
| Font | Plus Jakarta Sans Variable via `@fontsource-variable/plus-jakarta-sans` |
| Backend | Node.js + Express 5 (ESM) |
| Database | SQLite (`better-sqlite3`, WAL, foreign key aktif) + prepared statement terparameterisasi |
| Autentikasi | `bcrypt` (cost 12), `jsonwebtoken` (HS256, issuer `padeco-2026-api`, audience `padeco-2026-admin`), cookie HttpOnly via `cookie-parser` |
| Keamanan | `helmet` 9 (CSP & header keamanan), `cors` (allowlist origin + `credentials: true`), origin guard CSRF, `express-rate-limit` 8 (login 5 percobaan gagal / 15 menit / IP), sanitasi input |
| Konfigurasi | `dotenv` (`.env` di root proyek; contoh di `.env.example`) |
| Pengujian | Vitest 5 + Supertest (tes backend dengan database in-memory) |
| Linting | ESLint 10 + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` |

---

## Menjalankan Proyek

**Prasyarat:** Node.js `^20.19.0` atau `>=22.12.0` (disarankan versi LTS terbaru) dan npm.

```bash
# 1. Instal dependensi (frontend + backend)
npm install

# 2. Salin contoh konfigurasi, lalu isi .env (lihat bagian Konfigurasi Server)
#    Windows PowerShell: Copy-Item .env.example .env
cp .env.example .env

# 3. Buat JWT_SECRET acak (minimal 32 karakter) lalu isi ADMIN_USERNAME,
#    ADMIN_EMAIL, dan ADMIN_PASSWORD di .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 4. Buat database SQLite, akun admin, dan (opsional) data contoh
npm run seed

# 5. Jalankan backend Express (:4000) + Vite dev server (:5173) sekaligus
npm run dev:all
```

Setelah `npm run dev:all` berjalan:

- Portal publik: `http://localhost:5173`
- Dashboard admin: `http://localhost:5173/admin` atau `http://localhost:5173/#/admin`
- API health check: `http://localhost:4000/api/health` (atau lewat proxy `http://localhost:5173/api/health`)
- Login memakai `ADMIN_USERNAME` (atau `ADMIN_EMAIL`) dan `ADMIN_PASSWORD` yang Anda isi di `.env`.

Bila ingin menjalankan dua proses di terminal terpisah:

```bash
npm run server:dev   # backend Express dengan --watch di http://localhost:4000
npm run dev          # Vite dev server di http://localhost:5173 (proxy /api → :4000)
```

### Script npm

| Script | Kegunaan |
| --- | --- |
| `npm run dev` | Vite dev server (`http://localhost:5173`) dengan proxy `/api` ke backend. |
| `npm run server` | Menjalankan backend Express (`node server/index.js`) di `PORT` (default `4000`). |
| `npm run server:dev` | Sama seperti `server` tetapi dengan `node --watch`. |
| `npm run dev:all` | Menjalankan `server:dev` + `dev` sekaligus via `concurrently`. |
| `npm run seed` | Script seed terpisah: migrasi skema, buat/perbarui akun admin dari `.env`, dan isi data contoh bila `SEED_DEMO_DATA=true`. Idempoten — aman dijalankan ulang. |
| `npm run build` | Build produksi frontend ke folder `dist/`. |
| `npm run start` | Menjalankan server Express untuk produksi. Script `prestart` otomatis menjalankan seed idempoten lebih dulu (akun admin dari env dibuat/diperbarui + data contoh bila `SEED_DEMO_DATA=true`), sehingga database baru selalu punya akun admin. Bila `NODE_ENV=production` (atau `SERVE_FRONTEND=true`), server juga menyajikan `dist/` dari origin yang sama. |
| `npm run preview` | Pratinjau hasil build Vite (`http://localhost:4173`) — hanya frontend statis, tanpa API. |
| `npm run lint` | ESLint untuk seluruh proyek (frontend + backend). |
| `npm test` | Semua unit/integration test Vitest (frontend + backend). |

> **Catatan pengembangan:** Vite mem-proxy semua request `/api` ke `http://localhost:${PORT || 4000}` (dapat diubah dengan `VITE_API_PROXY_TARGET`), sehingga cookie sesi tetap **same-origin** di browser dan tidak memerlukan CORS saat development. Bila frontend dan backend dijalankan di origin berbeda, isi `FRONTEND_ORIGIN` di `.env` dengan origin frontend dan `VITE_API_BASE_URL` saat build (lihat [Konfigurasi Server (.env)](#konfigurasi-server-env)).

### Mode produksi satu origin (disarankan)

```bash
npm run build
# .env: NODE_ENV=production, JWT_SECRET=..., FRONTEND_ORIGIN=https://domain-anda
npm run seed
npm run start
```

Dengan `NODE_ENV=production`, Express otomatis menyajikan `dist/` (termasuk fallback SPA untuk `/admin`) dan memaksa cookie `Secure` (wajib HTTPS). Set `SERVE_FRONTEND=false` bila server hanya boleh melayani API.

Untuk mengakses Vite dev server dari perangkat lain di jaringan yang sama: `npm run dev -- --host` (tambahkan origin perangkat tersebut ke `FRONTEND_ORIGIN` bila frontend memanggil API lintas origin).

---

## Struktur Folder

```text
web-padeco/
├─ public/
│  ├─ logo-padeco.png          # Logo resmi PADECO (latar transparan, 512×512)
│  ├─ favicon.png              # Ikon tab browser
│  └─ apple-touch-icon.png     # Ikon perangkat Apple
├─ server/                     # ★ Backend Express 5 (ESM) + SQLite
│  ├─ index.js                 # Entry point: muat .env, buka DB, migrasi, listen PORT
│  ├─ app.js                   # Rakit app Express: helmet, CORS, CSRF guard, rute, error handler
│  ├─ config.js                # Validasi konfigurasi env (JWT, cookie, CORS, seed, dll.)
│  ├─ db/
│  │  ├─ index.js              # Buka koneksi SQLite (WAL, FK) + jalankan migrasi skema
│  │  ├─ schema.sql            # Tabel users, submissions, scores, score_defaults + constraint
│  │  ├─ repository.js         # Query terparameterisasi (prepared statements) + mapping aman
│  │  ├─ seed.js               # Seed idempoten: akun admin bcrypt + data contoh (dynamic import)
│  │  ├─ demoSubmissions.js    # Sumber 6 karya contoh; dimuat HANYA bila SEED_DEMO_DATA=true
│  │  └─ demoScores.js         # Sumber skor bawaan demo-1..demo-4; dimuat HANYA bila demo aktif
│  ├─ middleware/
│  │  ├─ auth.js               # requireAuth (verifikasi JWT cookie), requireAdmin (role), set/clear cookie
│  │  └─ security.js           # CORS allowlist + credentials, origin guard CSRF, rate limiter login
│  ├─ routes/
│  │  ├─ auth.js               # POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
│  │  ├─ public.js             # Endpoint publik: submissions, scores, penilaian publik, health
│  │  ├─ penilaian.js          # POST/PUT /api/penilaian/:submissionId (wajib admin)
│  │  └─ admin.js              # /api/admin/* (seluruhnya wajib login + role admin)
│  ├─ scripts/
│  │  └─ seed.js               # CLI `npm run seed`
│  ├─ utils/
│  │  ├─ members.js            # Parser nama anggota/tim (mandiri, tanpa impor dari src/)
│  │  ├─ sanitize.js           # Pembersih teks (buang tag HTML, karakter kontrol/zero-width)
│  │  ├─ validation.js         # Validasi payload login, karya, dan penilaian 5 kriteria + aturan skor
│  │  └─ youtube.js            # Validasi & normalisasi URL YouTube (mandiri, tanpa impor dari src/)
│  └─ tests/                   # Tes backend (Vitest + Supertest, DB in-memory)
│     ├─ auth.test.js          # Login/logout/me, JWT palsu/kedaluwarsa, role juri (403), rate limit
│     ├─ security.test.js      # CORS, CSRF origin guard, helmet, 401 endpoint sensitif, sanitasi XSS
│     ├─ works.test.js         # CRUD karya, hide/restore demo, penilaian, reset, cascade
│     ├─ seed.test.js          # Seed mandiri tanpa src/, SEED_DEMO_DATA=false/true, tanpa impor keluar server/
│     └─ helpers.js            # Helper tes: DB in-memory + app Express
├─ src/
│  ├─ admin/
│  │  ├─ AdminApp.jsx             # Wrapper auth (checking/authenticated/unauthenticated) + AdminDashboard
│  │  ├─ AdminLogin.jsx           # Form username/email + password, notice sesi, mapping error
│  │  ├─ AdminOverview.jsx        # Statistik penilaian, grafik 7 hari, institusi, karya terbaru
│  │  ├─ AdminSubmissions.jsx     # Manajemen karya: filter, cari, urut, pagination, CSV
│  │  ├─ AdminSubmissionModal.jsx # Modal tambah/edit karya + validasi + pratinjau
│  │  ├─ AdminScoring.jsx         # Halaman penilaian: statistik, filter, leaderboard, tabel/kartu
│  │  ├─ AdminScoringModal.jsx    # Modal penilaian 5 kriteria (slider + angka) + catatan
│  │  ├─ AdminSettings.jsx        # Info acara & akun, ekspor JSON/CSV, kelola demo, reset server
│  │  ├─ ConfirmDialog.jsx        # Dialog konfirmasi aksi penting (dengan animasi keluar)
│  │  ├─ adminAnalytics.js        # Statistik, deret 7 hari, peringkat institusi (+ test)
│  │  ├─ adminAnalytics.test.js
│  │  ├─ scoringFilters.js        # Baris penilaian, statistik skor, filter, leaderboard (+ test)
│  │  ├─ scoringFilters.test.js
│  │  ├─ submissionFilters.js     # Filter sumber, pencarian, pengurutan (+ test)
│  │  ├─ submissionFilters.test.js
│  │  ├─ useAdminSubmissions.js   # State karya + penilaian admin dari API; 401/403 → onAuthError
│  │  ├─ useDialogFocusTrap.js    # Kunci fokus, Esc, kunci scroll untuk dialog
│  │  ├─ admin.css                # Gaya dasar, tombol, form, kerangka sidebar/topbar
│  │  ├─ admin-login.css          # Gaya halaman login admin (termasuk notice & loading sesi)
│  │  ├─ admin-overview.css       # Gaya halaman ringkasan
│  │  ├─ admin-submissions.css    # Gaya tabel/kartu manajemen karya
│  │  ├─ admin-scoring.css        # Gaya halaman & modal penilaian
│  │  ├─ admin-modal.css          # Gaya modal editor & dialog konfirmasi
│  │  └─ admin-settings.css       # Gaya halaman pengaturan
│  ├─ components/
│  │  ├─ BrandIcons.jsx        # Ikon YouTube kustom
│  │  ├─ Countdown.jsx         # Hitung mundur Hero + status ringkas di panel panduan
│  │  ├─ Footer.jsx            # Footer CTA, navigasi, informasi, watermark, tautan Admin
│  │  ├─ GallerySection.jsx    # Pencarian, urutan, mode tampilan, state galeri
│  │  ├─ Header.jsx            # Topbar, header sticky, scroll spy, menu seluler
│  │  ├─ Hero.jsx              # Section hero + statistik
│  │  ├─ HeroShowcase.jsx      # Kolase visual hero (parallax, kartu video, badge)
│  │  ├─ Marquee.jsx           # Pita tema berjalan
│  │  ├─ ParticipantDetailModal.jsx # Modal detail peserta publik + skor + salin tautan
│  │  ├─ SubmissionCard.jsx    # Kartu karya (grid & list), chip skor, pemicu modal detail
│  │  ├─ SubmissionForm.jsx    # Formulir + validasi + pratinjau YouTube
│  │  ├─ SubmissionSection.jsx # Bagian formulir + panel panduan navy
│  │  ├─ Toast.jsx             # Notifikasi mengambang (dipakai publik & admin)
│  │  ├─ VideoModal.jsx        # Lightbox pemutar YouTube untuk admin (portal)
│  │  └─ YouTubeThumbnail.jsx  # Thumbnail dengan fallback berlapis
│  ├─ config/
│  │  └─ app.js                # Identitas acara, tenggat, batas anggota (tanpa rahasia/penyimpanan)
│  ├─ hooks/
│  │  ├─ useCountdown.js       # Hitung mundur per detik
│  │  ├─ useModalTransition.js # Status animasi keluar (isClosing) untuk modal/dialog
│  │  ├─ useScrollReveal.js    # Animasi muncul saat elemen masuk viewport
│  │  └─ useSubmissions.js     # State karya + skor publik dari API, statistik, kirim karya
│  ├─ services/
│  │  ├─ api.js                # Klien HTTP: credentials 'include', ApiError, isAuthError
│  │  ├─ authService.js        # loginAdmin, logoutAdmin, fetchCurrentAdmin (via /api/auth/*)
│  │  ├─ submissionService.js  # Facade data publik/admin/penilaian di atas REST API
│  │  └─ *.test.js             # Tes api, authService, submissionService (mock fetch)
│  ├─ utils/
│  │  ├─ csv.js                # Escape & ekspor CSV (BOM UTF-8) + test
│  │  ├─ download.js           # Pemicu unduhan berkas teks di browser
│  │  ├─ format.js             # Format tanggal/jam Indonesia (WIB), normalisasi, dll. + test
│  │  ├─ members.js            # Parser nama anggota/tim + inisial avatar (frontend; server punya salinan sendiri)
│  │  ├─ pagination.js         # Nomor halaman dengan elipsis + test
│  │  ├─ scoring.js            # 5 kriteria, validasi & ringkasan skor, format rata-rata (frontend; server punya aturan sendiri)
│  │  ├─ slug.js               # Slug & hash peserta (#peserta-...) + test
│  │  └─ youtube.js            # Validasi & normalisasi URL YouTube + URL thumbnail (frontend; server punya salinan sendiri)
│  ├─ App.jsx                  # Komposisi halaman publik, modal detail peserta, sinkron hash, toast
│  ├─ Root.jsx                 # Pemilih tampilan publik/admin berdasarkan URL (hash peserta tetap publik)
│  ├─ index.css                # Token desain, gaya komponen publik & modal detail, animasi, reduced motion
│  └─ main.jsx                 # Entry point React
├─ supabase/
│  └─ schema.sql               # (Lama/opsional) skema Supabase — tidak dipakai backend Express
├─ data/                       # (Dibuat saat seed, di-.gitignore) padeco.db + file WAL/SHM
├─ .env                        # Rahasia lokal (di-.gitignore): JWT_SECRET, kredensial admin, dll.
├─ .env.example                # Contoh variabel lingkungan tanpa nilai rahasia
├─ eslint.config.js
├─ index.html
├─ package.json
├─ vite.config.js
└─ README.md
```

---

## Konfigurasi Acara

Semua pengaturan acara terpusat di `src/config/app.js`:

```js
export const APP_CONFIG = {
  eventName: 'PADECO 2026',
  organizer: 'Fakultas Ilmu Komputer, Universitas Al-Khairiyah',
  theme: 'Generasi Berkarakter, Wujudkan Semangat Lewat Karya Digital',
  deadlineIso: '2026-12-23T23:59:00+07:00',
  deadlineLabel: '23 Desember 2026 · 23.59 WIB',
  maxMembers: 12,
};
```

| Properti | Kegunaan |
| --- | --- |
| `eventName`, `organizer`, `theme` | Teks branding di header, footer, marquee, dan metadata. |
| `deadlineIso` | Target hitung mundur (ISO-8601 dengan offset `+07:00`). Setelah lewat, UI menampilkan "Tenggat pengumpulan telah berakhir". |
| `deadlineLabel` | Label tenggat yang ditampilkan di topbar, hero, panel panduan, dan footer. |
| `maxMembers` | Batas jumlah nama yang diproses dari satu kiriman (juga ditegakkan di validasi & constraint database). |

> **Catatan tenggat:** hitung mundur bersifat indikator visual. Formulir tetap dapat mengirim setelah tenggat kecuali Anda menambahkan penegakan waktu di server (mis. pengecekan `Date.now()` di `POST /api/submissions`).

Konfigurasi acara tidak memuat sandi, kunci penyimpanan, atau opsi data demo — semuanya dikelola backend melalui `.env` dan database.

---

## Konfigurasi Server (.env)

Seluruh konfigurasi backend dibaca dari `.env` di root proyek (dimuat oleh `server/index.js` dan `server/scripts/seed.js`). Salin `.env.example` menjadi `.env`; **`.env` sudah tercantum di `.gitignore` dan tidak boleh di-commit**.

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `NODE_ENV` | – | `development` | `production` memaksa cookie `Secure` dan default `SERVE_FRONTEND=true`. |
| `PORT` | – | `4000` | Port server Express. Vite dev server otomatis mem-proxy `/api` ke port ini. |
| `DATABASE_URL` | – | `file:./data/padeco.db` | Lokasi file SQLite. Path relatif dihitung dari root proyek. Produksi boleh memakai path absolut, mis. `file:/var/data/padeco.db`. |
| `FRONTEND_ORIGIN` | Ya (produksi) | `http://localhost:5173` (non-produksi) | Origin frontend yang diizinkan untuk CORS + credentials. Boleh lebih dari satu, pisahkan dengan koma. **Wildcard `*` ditolak** saat startup. |
| `JWT_SECRET` | **Ya** | – | Kunci penandatangan JWT (HS256), **minimal 32 karakter acak**. Buat dengan `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | – | `8h` | Masa berlaku sesi & `maxAge` cookie. Format `30m`, `4h`, `8h`, `1d`; dibatasi 5 menit–24 jam. |
| `COOKIE_SAMESITE` | – | `strict` | `strict` atau `lax`. |
| `COOKIE_SECURE` | – | `false` | Di `NODE_ENV=production` cookie **selalu** `Secure`. Di development biarkan `false` untuk `http://localhost`. |
| `BCRYPT_SALT_ROUNDS` | – | `12` | Biaya bcrypt (10–15, minimal 10). Dipakai saat seed dan hash tiruan login. |
| `ADMIN_USERNAME` | Ya (seed) | – | Username admin awal (3–50 karakter: huruf, angka, `.`, `_`, `-`). Hanya dipakai `npm run seed`. |
| `ADMIN_EMAIL` | Ya (seed) | – | Email admin awal. Hanya dipakai `npm run seed`. |
| `ADMIN_PASSWORD` | Ya (seed) | – | Password admin awal (minimal 8 karakter, maks. 72 byte). Di-hash bcrypt sebelum disimpan. Hanya dipakai `npm run seed`. |
| `SEED_DEMO_DATA` | – | `true` | `true` = seed juga memasukkan 6 karya contoh + 4 skor bawaannya (dan mengisi `score_defaults`). Set `false` untuk produksi tanpa data contoh. |
| `TRUST_PROXY` | – | mati | Jumlah hop reverse proxy tepercaya (mis. `1` di Nginx/Railway) agar `req.ip` dan rate limit membaca IP klien dengan benar. `true` diperlakukan sebagai `1`. |
| `SERVE_FRONTEND` | – | `true` saat `NODE_ENV=production`, selain itu `false` | `true` = Express juga menyajikan hasil build `dist/` (termasuk fallback SPA `/admin`) dari origin yang sama. |
| `COOKIE_NAME` | – | `padeco_admin_session` | Nama cookie sesi (opsional, 3–40 karakter aman). |
| `VITE_API_BASE_URL` | – | kosong | Hanya untuk frontend. Kosongkan bila frontend memanggil `/api` pada origin yang sama (proxy Vite / `SERVE_FRONTEND=true`). Diisi penuh (mis. `https://api.domain-anda`) bila frontend & API beda origin. |
| `VITE_API_PROXY_TARGET` | – | `http://localhost:${PORT}` | Hanya untuk Vite dev server: target proxy `/api`. |

Konfigurasi divalidasi saat startup (`server/config.js`); bila ada yang salah (mis. `JWT_SECRET` kosong/terlalu pendek, `FRONTEND_ORIGIN=*`), server berhenti dengan pesan yang jelas tanpa membocorkan rahasia.

---

## Data Contoh (Dummy)

- Enam karya contoh didefinisikan di `server/db/demoSubmissions.js` dan dimasukkan ke tabel `submissions` oleh `npm run seed` (flag `is_demo = 1`) bila `SEED_DEMO_DATA=true`. Karya contoh tampil dengan badge **Contoh**.
- **Skor bawaan** untuk sebagian karya contoh berasal dari `server/db/demoScores.js` dan di-seed ke `scores` (`is_default = 1`) sekaligus dicatat di tabel `score_defaults`: `demo-1` (446 · rata-rata 89,2), `demo-2` (425 · 85,0), `demo-3` (394 · 78,8), dan `demo-4` (437 · 87,4) **sudah dinilai**, sedangkan `demo-5` dan `demo-6` **belum dinilai**. Dengan data awal ini, ringkasan admin menampilkan 06 karya masuk, 04 sudah dinilai, 02 belum dinilai, dan rata-rata keseluruhan 85,1.
- **Mandiri di folder `server/`:** `server/db/seed.js` tidak mengimpor file demo secara statis. Kedua file demo hanya dimuat lewat `import()` dinamis di dalam cabang `config.demoDataEnabled` (`SEED_DEMO_DATA=true`). Saat `SEED_DEMO_DATA=false`, file demo tidak pernah dimuat sama sekali — tabel tetap dibuat dan akun admin tetap di-seed — sehingga seed & server tetap jalan di container produksi yang hanya berisi `server/` + `dist/` tanpa folder `src/`.
- Video yang dipakai adalah film terbuka berlisensi bebas (Blender Foundation: _Spring_, _Charge_, _Cosmos Laundromat_, _Tears of Steel_, _Big Buck Bunny_) sebagai pratinjau tampilan.
- Seed bersifat **idempoten**: menjalankan ulang `npm run seed` memperbarui akun admin dari `.env` tanpa menghapus karya peserta, dan **tidak menimpa penilaian yang sudah diubah admin** (skor awal hanya diisi untuk karya contoh yang belum punya penilaian; `score_defaults` diperbarui).
- Untuk produksi tanpa data contoh: set `SEED_DEMO_DATA=false` sebelum seed (atau sembunyikan/tampilkan karya contoh lewat dashboard). Karya contoh hanya ada di database bila di-seed.
- Admin dapat **menyembunyikan / menampilkan kembali** karya contoh satu per satu dari dashboard (`is_hidden = 1`). Karya contoh tersembunyi tidak muncul di galeri publik, endpoint skor publik, statistik penilaian, maupun daftar penilaian admin.
- Admin dapat **mengubah penilaian** karya contoh lewat halaman Penilaian; perubahan disimpan di tabel `scores` dengan `is_default = 0` dan `scored_by` terisi. **Reset Data Server** menghapus semua penilaian lalu memulihkan skor bawaan karya contoh dari `score_defaults`.

---

## Alur Data & API

```text
SubmissionForm ──onSubmit──▶ App.handleCreateSubmission ──▶ useSubmissions.addSubmission
                                                              │
                                                              ▼
                                          submissionService.createSubmission()
                                          (POST /api/submissions · credentials: 'include')
                                                              │
                                                              ▼
                              Express: validasi + sanitasi → SQLite (tabel submissions)
                                                              │
                                                              ▼
                        state React diperbarui (kartu + statistik) → toast "Karya berhasil dikirim!"
                                                              │
                                                              ▼
                        GallerySection di-remount, filter reset, kartu baru disorot & digulir
```

**Saat halaman publik dimuat**, `useSubmissions()` memanggil `listSubmissions()` dan `listScoreRecords()` secara paralel — keduanya `fetch` ke `GET /api/submissions` dan `GET /api/scores` dengan `credentials: 'include'`. Hasilnya dipetakan menjadi daftar karya dan `scoresById` untuk kartu galeri serta modal detail peserta. Semua fungsi di `src/services/submissionService.js` adalah facade tipis di atas `apiRequest` (`src/services/api.js`); tidak ada data aplikasi yang disimpan di browser.

**Saat halaman admin dimuat**, `AdminApp` memanggil `GET /api/auth/me` untuk menentukan status sesi (`checking` → `authenticated` | `unauthenticated`). Panel `AdminDashboard` (beserta hook `useAdminSubmissions`) hanya di-mount setelah server menyatakan sesi valid dan ber-role admin; hook itu memuat `GET /api/admin/submissions` dan `GET /api/admin/scores`. Bila endpoint admin membalas **401/403**, `onAuthError` memanggil `handleSessionInvalid`: panel admin dilepas (state halaman/modal/data ikut hilang) dan pengguna dikembalikan ke form login dengan notifikasi **"Sesi berakhir"** atau **"Akses ditolak"**.

### Sesi & Cookie

- `POST /api/auth/login` memvalidasi payload (`username` = username atau email + `password`), mencari akun (`COLLATE NOCASE`), membandingkan password dengan `bcrypt.compare` (akun tidak ditemukan tetap menjalankan compare terhadap hash tiruan agar waktu respons setara), lalu menandatangani JWT `{ sub: String(user.id), role }` dengan HS256, `issuer: padeco-2026-api`, `audience: padeco-2026-admin`, dan `expiresIn: JWT_EXPIRES_IN`.
- JWT dikirim **hanya** lewat `Set-Cookie: padeco_admin_session=...` dengan atribut `HttpOnly`, `SameSite=strict` (default; dapat `lax`), `Path=/api`, `Max-Age` = masa berlaku JWT, dan `Secure` di produksi. Body respons hanya `{ user }` (tanpa `password_hash`, tanpa token). JavaScript frontend tidak pernah bisa membaca atau menyimpan token.
- Kegagalan kredensial (username tidak ada atau password salah) selalu menghasilkan **401** dengan pesan generik `"Username atau password salah."`.
- `requireAuth` membaca cookie, memverifikasi signature/issuer/audience/expiry, lalu memeriksa ulang bahwa akun masih ada di database dan `role` di token sama dengan role saat ini (cookie dibersihkan bila tidak valid/kedaluwarsa). `requireAdmin` menolak akun dengan role selain `admin` dengan **403**.
- `POST /api/auth/logout` menghapus cookie sesi (atribut sama dengan saat dipasang).
- Rate limit login: maksimal **5 percobaan gagal per 15 menit per IP**; percobaan sukses tidak dihitung dan mereset hitungan. Percobaan gagal berikutnya mendapat **429** dengan pesan untuk mencoba lagi dalam 15 menit.

### Tabel Endpoint

Semua respons sukses berbentuk `{ data }` (kecuali auth `{ user }`, logout `{ message }`, health `{ status }`), error berbentuk `{ error, fieldErrors? }`, dan seluruh respons `/api` membawa `Cache-Control: no-store`.

#### Autentikasi

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Publik (rate-limited) | Body `{ username, password }` (`username` boleh username atau email). Sukses 200 `{ user }` + cookie HttpOnly. Gagal kredensial 401 generik; payload tidak valid 400 `fieldErrors`; terlalu banyak percobaan gagal 429. |
| `POST` | `/api/auth/logout` | Publik | Menghapus cookie sesi. 200 `{ message }`. |
| `GET` | `/api/auth/me` | Login + role `admin` | 200 `{ user }` (id, username, email, role, createdAt). 401 bila belum/tidak valid, 403 bila bukan admin. |

#### Publik (tanpa login, data aman publik)

| Method | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/api/health` | `{ status: 'ok' }`. |
| `GET` | `/api/submissions` | Daftar karya yang tampil di galeri (tanpa karya tersembunyi; kolom internal tidak dikirim). |
| `GET` | `/api/submissions/:id` | Detail satu karya tampil; 404 bila tidak ada/tersembunyi. |
| `POST` | `/api/submissions` | Kirim karya baru dari formulir publik. Sukses 201 `{ data }`; validasi gagal 422 `{ error, fieldErrors }`; body > 32 KB → 413. |
| `GET` | `/api/scores` | Seluruh penilaian untuk karya yang tampil. |
| `GET` | `/api/submissions/:id/penilaian` | Detail penilaian satu karya tampil (`{ data: null }` bila belum dinilai); 404 bila karya tidak ada/tersembunyi. |

#### Penilaian (wajib login + role `admin`)

| Method | Path | Keterangan |
| --- | --- | --- |
| `POST` | `/api/penilaian/:submissionId` | Simpan penilaian baru (upsert). Body `{ scores: { liveDemo, technical, functionality, presentation, uiux }, note? }`. Sukses 200 `{ data }`. Tidak valid 422 `{ error, fieldErrors }`; karya tidak ada 404. |
| `PUT` | `/api/penilaian/:submissionId` | Perbarui penilaian (upsert yang sama). |

#### Admin internal (wajib login + role `admin`, prefix `/api/admin`)

| Method | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/api/admin/submissions` | Semua karya termasuk karya contoh tersembunyi (dengan `isHidden`, `updatedAt`). |
| `GET` | `/api/admin/scores` | Semua penilaian termasuk penanda `isDefault`. |
| `GET` | `/api/admin/users` | Daftar akun internal (tanpa `password_hash`). |
| `POST` | `/api/admin/submissions` | Tambah karya dari dashboard (validasi sama dengan publik). 201 `{ data }`. |
| `PUT` | `/api/admin/submissions/:id` | Edit karya peserta. Karya contoh ditolak 400; 404 bila tidak ada; 422 bila tidak valid. |
| `DELETE` | `/api/admin/submissions/:id` | Hapus permanen karya peserta (penilaiannya ikut terhapus via `ON DELETE CASCADE`). Karya contoh ditolak 400. |
| `POST` | `/api/admin/submissions/:id/hide` | Sembunyikan karya contoh (`is_hidden = 1`). Non-demo ditolak 400. |
| `POST` | `/api/admin/submissions/:id/restore` | Tampilkan kembali karya contoh (`is_hidden = 0`). |
| `POST` | `/api/admin/demo/restore-all` | Tampilkan kembali semua karya contoh. `{ data: { restored } }`. |
| `DELETE` | `/api/admin/participants` | Hapus semua karya peserta + penilaiannya. `{ data: { removed, removedScores } }`. |
| `POST` | `/api/admin/reset` | Reset penuh: hapus karya peserta, hapus semua penilaian, pulihkan skor bawaan karya contoh dari `score_defaults`, tampilkan semua karya contoh. `{ data: { removedSubmissions, restoredDemos, removedScores } }`. |

Selain itu, origin guard menolak request pengubah data (`POST`/`PUT`/`PATCH`/`DELETE`) yang membawa header `Origin` asing dengan **403** (`"Asal permintaan tidak diizinkan."`), dan middleware CORS menolak origin yang tidak ada di `FRONTEND_ORIGIN` dengan **403** (`"Origin tidak diizinkan mengakses API ini."`). Endpoint `/api/*` yang tidak dikenal mengembalikan 404 JSON.

### Kontrak data

Karya (`submissions`):

```js
{
  id: 'sub-...',                                    // string unik
  members: ['Nama Tim', 'Anggota 1', 'Anggota 2'],  // 1–12 nama; item pertama = judul kartu
  institution: 'SMAN 1 Cilegon',                    // 2–100 karakter
  youtubeId: 'aqz-KE-bpKQ',                         // 11 karakter ID video YouTube
  youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', // selalu URL ternormalisasi
  createdAt: '2026-12-20T05:00:00.000Z',            // ISO-8601
  isDemo: false,                                    // true hanya untuk karya contoh hasil seed
  // khusus respons admin:
  isHidden: false,                                  // true bila karya contoh disembunyikan
  updatedAt: '2026-12-20T06:00:00.000Z'             // atau null
}
```

Penilaian (`scores`) dihubungkan ke karya lewat `submissionId` (satu karya maksimal satu penilaian):

```js
{
  submissionId: 'sub-...',                          // ID karya yang dinilai
  scores: {
    liveDemo: 92,                                   // Demonstrasi Live & Eksekusi Agen AI (0–100)
    technical: 88,                                  // Penguasaan Teknis & Tanya Jawab
    functionality: 90,                              // Fungsionalitas & Stabilitas Aplikasi
    presentation: 87,                               // Kualitas Presentasi & Pitch Deck
    uiux: 89                                        // UI/UX & Kesiapan Pengguna
  },
  note: 'Catatan/feedback opsional juri.',          // maks. 500 karakter setelah sanitasi (boleh kosong)
  updatedAt: '2026-12-20T02:30:00.000Z',            // ISO-8601
  // khusus respons admin:
  isDefault: false                                  // true bila masih skor bawaan hasil seed (belum diubah admin)
}
```

Setiap kriteria wajib berupa **bilangan bulat 0–100** (`SCORE_MIN`–`SCORE_MAX`), total maksimal `500` (`MAX_TOTAL_SCORE`), dan rata-rata ditampilkan satu angka desimal gaya Indonesia (mis. `89,2`). Payload penilaian yang tidak valid ditolak server dengan **422** dan `fieldErrors` per kriteria/catatan (frontend memetakannya ke `ScoreValidationError`); karya yang tidak ada → **404**.

**Sanitasi:** nama anggota, institusi, dan catatan juri dibersihkan server-side (`server/utils/sanitize.js`): normalisasi Unicode, membuang karakter kontrol/zero-width, membuang tag HTML dan tanda kurung sudut secara berulang (termasuk input bertumpuk seperti `<scr<script>ipt>`), lalu merapikan spasi. URL YouTube divalidasi & dinormalkan dengan aturan yang sama seperti frontend (backend memakai salinan mandiri di `server/utils/youtube.js`, frontend di `src/utils/youtube.js`). Frontend merender teks sebagai teks React (tanpa `dangerouslySetInnerHTML`), dan server juga mengirim header CSP `script-src 'self'`.

### Aturan cascade & reset

- **Hapus satu karya peserta** (`DELETE /api/admin/submissions/:id`) ikut menghapus penilaiannya (`scores.submission_id REFERENCES submissions(id) ON DELETE CASCADE`) sehingga tidak ada skor yatim.
- **Hapus semua karya peserta** (`DELETE /api/admin/participants`) menghapus seluruh baris `submissions` dengan `is_demo = 0` beserta penilaiannya (cascade); karya contoh, skor, dan status sembunyinya tidak terpengaruh. Jumlah karya & penilaian yang terhapus dikembalikan di respons dan dilaporkan di toast.
- **Reset Data Server** (`POST /api/admin/reset`) menghapus karya peserta, menghapus seluruh baris `scores`, menyalin ulang skor bawaan dari `score_defaults` untuk karya contoh (`is_default = 1`), dan menampilkan kembali semua karya contoh (`is_hidden = 0`).
- **Karya contoh yang disembunyikan** tidak dihitung dalam statistik penilaian, tidak muncul di daftar Penilaian, dan tidak dapat dinilai dari UI sampai ditampilkan kembali.

---

## Dashboard Admin

Dashboard admin adalah bagian terpisah dari portal publik yang dirender oleh `src/Root.jsx` ketika URL cocok dengan `/admin` atau `#/admin`. Tautan halus **Admin** juga tersedia di bagian bawah footer portal publik.

- `/admin` — path bersih; memerlukan fallback SPA di server hosting (server Express dengan `SERVE_FRONTEND=true` sudah menyediakannya, lihat [Deploy](#deploy)).
- `#/admin` — selalu berfungsi di hosting statis apa pun dan dapat dibuka dari footer publik tanpa memuat ulang halaman.
- Tombol **Lihat situs publik** di sidebar/topbar dan **Kembali ke portal** di halaman login mengarah ke `import.meta.env.BASE_URL`.

### Akses & Login Admin

- **Kredensial:** tidak ada sandi bawaan di kode. Akun admin dibuat oleh `npm run seed` dari `ADMIN_USERNAME`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD` di `.env`; password disimpan sebagai hash bcrypt (cost `BCRYPT_SALT_ROUNDS`, default 12) di tabel `users`. Tabel `users` memiliki kolom `id`, `username`, `email`, `password_hash`, `role` (`CHECK role IN ('admin','juri')`, default `admin`), `created_at`.
- **Form login** (`src/admin/AdminLogin.jsx`): kolom **Username atau Email** dan **Password** (dengan tombol tampilkan/sembunyikan), status sibuk saat mengirim, pemetaan `fieldErrors` 400 ke kolom terkait, dan pesan error server (401 generik, 429 rate limit, 5xx) di area form. Tidak ada verifikasi kredensial atau pengecekan peran di sisi klien — `loginAdmin({ username, password })` hanya memanggil `POST /api/auth/login` lalu memastikan sesi dengan `GET /api/auth/me`; bila `/me` membalas 401/403, sesi setengah jadi diakhiri (best-effort `POST /api/auth/logout`) dan error ditampilkan.
- **Sesi:** JWT berumur `JWT_EXPIRES_IN` (default 8 jam) di cookie HttpOnly. Tidak ada token/flag login di `localStorage` maupun `sessionStorage`. Saat halaman admin dimuat, `GET /api/auth/me` menentukan apakah form login atau panel admin yang ditampilkan:
  - `checking` → layar "Memeriksa sesi admin..." (`.adm-auth-loading`).
  - `authenticated` → panel admin (`AdminDashboard`) di-mount dan data diambil dari endpoint `/api/admin/*`.
  - `unauthenticated` → form login. 401 saat pemeriksaan awal dianggap wajar (tanpa notifikasi); 403 menampilkan notice **"Akses ditolak"**; kegagalan jaringan/server menampilkan notice **"Server tidak dapat dihubungi"**.
- **Penanganan 401/403 di tengah sesi:** setiap mutasi/refetch di `useAdminSubmissions` yang menerima 401/403 diteruskan ke `handleSessionInvalid` → panel admin ditutup, kembali ke form login, dan notice **"Sesi berakhir"** (401) atau **"Akses ditolak"** (403) tampil di atas form. Error 401/403 tidak memunculkan toast ganda.
- **Keluar:** tombol **Keluar** memanggil `POST /api/auth/logout` (cookie dihapus server), melepas panel admin, dan menampilkan toast "Berhasil keluar" di halaman login. Bila server tidak dapat dihubungi, pengguna diberi tahu bahwa sesi belum terhapus di server dan diminta memuat ulang halaman.
- **Rate limit:** 5 percobaan login gagal per 15 menit per IP; percobaan berikutnya dibalas 429 dan pesannya ditampilkan di form.
- **Role `juri`:** akun dengan role selain `admin` dapat lolos login (kredensial benar) tetapi ditolak **403** oleh `requireAdmin` di `/api/auth/me` dan seluruh endpoint admin; frontend mengakhiri sesi tersebut dan menampilkan notice "Akses ditolak".

### Fitur Dashboard

Navigasi admin terdiri atas empat halaman (perpindahan halaman memakai state lokal di `AdminApp.jsx`, tanpa rute baru):

1. **Ringkasan**
   - Banner sambutan dengan tanggal panjang WIB, hitung mundur tenggat langsung (format `Sisa N hari · HH:MM:SS`), dan pintasan **Tambah Karya**, **Beri Penilaian** (membuka halaman Penilaian), serta **Kelola Semua Karya**.
   - Empat kartu statistik penilaian karya tampil: **Total Karya Masuk**, **Sudah Dinilai**, **Belum Dinilai**, dan **Rata-rata Skor Keseluruhan** (skala 0–100 dari karya yang sudah dinilai; karya contoh tersembunyi tidak dihitung).
   - Grafik batang **pengumpulan 7 hari terakhir** (termasuk hari ini, dihitung menurut WIB).
   - **Peringkat institusi** (5 teratas): variasi huruf besar/kecil dan spasi berlebih digabung sebagai satu institusi; ejaan yang lebih dulu muncul dipakai sebagai nama.
   - **Karya terbaru** (5 teratas) dengan thumbnail yang dapat diklik untuk memutar pratinjau video (memakai `VideoModal`).
2. **Karya Peserta**
   - Tab sumber: **Semua Tampil**, **Karya Peserta**, **Contoh**, dan **Disembunyikan**, lengkap dengan jumlah masing-masing.
   - Pencarian instan pada nama anggota, institusi, dan ID video; pengurutan terbaru, terlama, nama A–Z/Z–A, dan institusi A–Z; tombol **Reset filter** dan info rentang hasil.
   - Tabel di layar ≥ 1180 px dan kartu responsif di layar lebih kecil; pagination 8 karya per halaman yang otomatis kembali ke halaman 1 saat filter berubah.
   - Aksi: **putar** pratinjau, **tambah** karya peserta baru, **edit** karya peserta, **hapus** karya peserta (dengan dialog konfirmasi; penilaiannya ikut terhapus), serta **sembunyikan/tampilkan kembali** karya contoh (toast menyediakan aksi **Tampilkan lagi**).
   - **Ekspor CSV** berisi daftar yang sedang terfilter dan terurut (UTF-8 BOM, pemisah baris CRLF, aman untuk nama dengan koma/kutip/baris baru).
3. **Penilaian** — halaman pemberian skor juri; rincian di [Penilaian Karya (Juri)](#penilaian-karya-juri).
4. **Pengaturan**
   - Informasi acara (nama, penyelenggara, tema, tenggat) dan seksi **Keamanan & Akses** berisi info akun yang sedang masuk (username, email, role) serta penjelasan sesi cookie HttpOnly.
   - Ekspor seluruh data dalam format **JSON** (`meta` + semua record karya, termasuk karya contoh tersembunyi, + array `scores` penilaian juri; `meta` memuat `totalRecords`, `visibleWorks`, `hiddenDemos`, `totalScores`, `scoredVisibleWorks`, dan `storage: 'server'`) dan **CSV karya tampil** (hanya karya yang tampil di galeri publik).
   - Ringkasan karya contoh aktif/tersembunyi dan tombol **Tampilkan Semua Karya Contoh**.
   - **Zona berbahaya:** hapus semua karya peserta beserta penilaiannya, dan **Reset Data Server** (menghapus karya peserta, menghapus penilaian sehingga skor contoh kembali ke bawaan dari `score_defaults`, serta menampilkan kembali semua karya contoh), masing-masing dengan dialog konfirmasi.

Sidebar menampilkan lencana jumlah karya tampil di galeri pada menu **Karya Peserta** dan jumlah karya tampil yang belum dinilai pada menu **Penilaian** (mis. `06` dan `02` pada data awal), plus info akun (username + email) dan status server di bagian bawah. Toast dipakai untuk umpan balik aksi: masuk ("Berhasil masuk"), keluar ("Berhasil keluar", tetap tampil di halaman login), simpan/perbarui penilaian ("Penilaian berhasil disimpan" / "Penilaian diperbarui" beserta total dan rata-rata), kelola karya, ekspor, dan reset.

Modal tambah/edit memakai aturan validasi yang sama dengan formulir publik (nama dipisah baris/koma, instansi 2–100 karakter, URL YouTube yang dinormalisasi) dan menampilkan pratinjau thumbnail saat URL valid. Dialog konfirmasi dan seluruh modal mendukung tombol `Escape`, kunci fokus, animasi keluar (`useModalTransition`), dan mengembalikan fokus ke pemicunya; drawer seluler ditutup lewat `Escape`, klik backdrop, tombol tutup, atau saat navigasi.

### Penilaian Karya (Juri)

Halaman **Penilaian** di dashboard admin dipakai dewan juri untuk memberi dan memperbarui skor karya yang tampil di galeri publik (karya contoh tersembunyi tidak diikutkan). Halaman ini tidak menambah rute baru — tetap di `/admin` atau `#/admin`.

- **Ringkasan statistik** (empat kartu): **Total Karya Masuk** (karya tampil), **Sudah Dinilai** (dengan persentase penyelesaian), **Belum Dinilai**, dan **Rata-rata Skor Keseluruhan** (rata-rata dari rata-rata karya yang sudah dinilai, skala 0–100, format satu desimal gaya Indonesia seperti `85,1`).
- **Daftar karya**:
  - Tabel di layar ≥ 1280 px dengan kolom **Nama Anggota** (plus lencana peringkat `#1`, `#2`, … untuk karya yang sudah dinilai), **Asal Sekolah / Instansi**, **Link YouTube** (tombol ringkas yang membuka video di tab baru), **Status Penilaian** ("Sudah Dinilai" / "Belum Dinilai"), **Total Skor** (`446/500` dan `Rata-rata 89,2`, atau `—`), serta kolom **Aksi**.
  - Kartu responsif di layar < 1280 px dengan informasi yang sama.
  - Tab filter status **Semua**, **Belum Dinilai**, dan **Sudah Dinilai** beserta jumlah masing-masing; pencarian instan pada nama anggota, institusi, catatan juri, dan ID YouTube; pengurutan **Skor Tertinggi** (bawaan, sekaligus papan peringkat: karya yang sudah dinilai tampil lebih dulu berdasarkan rata-rata lalu total, disusul yang belum dinilai), **Skor Terendah**, **Terbaru**, dan **Nama A–Z**; pagination 8 karya per halaman; tombol **Reset filter**; state loading, error, dan kosong.
  - Tombol aksi per karya: **Beri Nilai** (belum dinilai) atau **Edit Nilai** (sudah dinilai).
- **Modal penilaian**:
  - Lima kriteria resmi, masing-masing dengan slider 0–100 dan input angka 0–100: **Demonstrasi Live & Eksekusi Agen AI**, **Penguasaan Teknis & Tanya Jawab**, **Fungsionalitas & Stabilitas Aplikasi**, **Kualitas Presentasi & Pitch Deck**, serta **UI/UX & Kesiapan Pengguna**.
  - Nilai awal untuk karya yang belum dinilai adalah 75 per kriteria (total 375); saat mengedit, nilai dan catatan tersimpan langsung terisi.
  - Ringkasan **total** (`/500`, skala 0–500) dan **rata-rata** (`/100`) diperbarui real-time saat slider atau input angka diubah.
  - **Catatan/feedback juri** opsional (maks. 500 karakter) dengan penghitung karakter; server membersihkan tag HTML/karakter kontrol sebelum disimpan.
  - Validasi klien: nilai kosong, desimal, atau di luar 0–100 ditolak dengan pesan per kriteria; fokus berpindah ke kolom tidak valid pertama dan penyimpanan diblokir. Server memvalidasi ulang payload (422 `fieldErrors` dipetakan kembali ke modal). Error penyimpanan ditampilkan di dalam modal dan sebagai toast "Gagal menyimpan penilaian".
  - Modal mendukung kunci fokus, `Escape`, klik backdrop, tombol tutup, dan animasi keluar; tombol simpan menampilkan status sibuk dan modal tidak dapat ditutup saat menyimpan.
- **Setelah disimpan**: `POST /api/penilaian/:submissionId` (baru) atau `PUT /api/penilaian/:submissionId` (edit) menyimpan penilaian ke database melalui `requireAuth` + `requireAdmin`. State admin dan statistik langsung diperbarui, toast menampilkan "Penilaian berhasil disimpan" atau "Penilaian diperbarui" dengan pesan total/rata-rata (mis. "Tim Pena Digital mendapat total 440/500 dengan rata-rata 88,0."), dan galeri publik yang dimuat ulang/reflect akan menampilkan skor terbaru. Bila sesi sudah tidak berlaku, server membalas 401/403 dan dashboard kembali ke login dengan notice.

### Operasi Data Admin

Komponen admin tidak memanggil `fetch` secara langsung; semuanya melewati facade `src/services/submissionService.js` yang memanggil REST API:

| Fungsi (`submissionService.js`) | Kegunaan | Endpoint |
| --- | --- | --- |
| `listSubmissions()` | Baca karya tampil untuk galeri publik | `GET /api/submissions` |
| `createSubmission(payload)` | Tambah karya (dipakai publik & admin) | `POST /api/submissions` |
| `listScoreRecords()` | Baca penilaian untuk karya tampil | `GET /api/scores` |
| `fetchPublicScore(submissionId)` | Detail penilaian satu karya tampil | `GET /api/submissions/:id/penilaian` |
| `listAdminSubmissions()` | Baca semua karya termasuk contoh tersembunyi | `GET /api/admin/submissions` |
| `listAdminScoreRecords()` | Baca semua penilaian (dengan `isDefault`) | `GET /api/admin/scores` |
| `addAdminSubmission(payload)` | Tambah karya dari dashboard | `POST /api/admin/submissions` |
| `updateSubmission(id, payload)` | Edit karya peserta (`createdAt`, `isDemo` dipertahankan) | `PUT /api/admin/submissions/:id` |
| `deleteSubmission(id)` | Hapus permanen karya peserta beserta penilaiannya | `DELETE /api/admin/submissions/:id` |
| `hideDemoSubmission(id)` / `restoreDemoSubmission(id)` | Sembunyikan / tampilkan kembali satu karya contoh | `POST /api/admin/submissions/:id/hide` · `POST /api/admin/submissions/:id/restore` |
| `restoreDemoSubmissions()` | Tampilkan kembali semua karya contoh | `POST /api/admin/demo/restore-all` |
| `saveScoreRecord(submissionId, payload, { isUpdate })` | Simpan/perbarui (upsert) penilaian satu karya; memetakan 422 ke `ScoreValidationError` | `POST` (baru) / `PUT` (edit) `/api/penilaian/:submissionId` |
| `clearUserSubmissions()` | Hapus semua karya peserta beserta penilaiannya | `DELETE /api/admin/participants` |
| `resetAllData()` | Hapus karya peserta, pulihkan semua karya contoh, dan pulihkan skor bawaan | `POST /api/admin/reset` |

`hasScoreOverrides` di `useAdminSubmissions` dihitung dari data admin: `records.some((record) => !record.isDefault)` — bernilai `true` bila ada penilaian yang bukan lagi skor bawaan (karya peserta yang dinilai atau skor karya contoh yang diubah admin).

Nama berkas ekspor memakai tanggal WIB: `padeco-2026-karya-YYYY-MM-DD.csv` (ekspor dari halaman Karya Peserta), `padeco-2026-data-YYYY-MM-DD.json` (JSON lengkap; array `scores` memuat `submissionId`, `scores`, `total`, `average`, `note`, `updatedAt`), dan `padeco-2026-karya-tampil-YYYY-MM-DD.csv` (CSV karya tampil dari Pengaturan).

### Perilaku & Batasan Dashboard

- **Autentikasi & otorisasi sepenuhnya di server.** Frontend hanya menampilkan/menyembunyikan UI berdasarkan jawaban `/api/auth/me` dan status 401/403 dari endpoint API. Menyembunyikan elemen di browser bukan kontrol keamanan — setiap endpoint admin dan penilaian tetap memeriksa JWT dan role `admin` di backend.
- **Data tersimpan di server.** Semua perubahan admin (karya, penilaian, sembunyikan/tampilkan contoh, reset) langsung ditulis ke database SQLite dan terlihat oleh semua pengunjung galeri publik.
- **Satu penilaian per karya.** Skor yang diberikan lewat halaman Penilaian disimpan di tabel `scores` (satu record per `submissionId`, upsert) dengan `scored_by` mencatat akun admin terakhir yang menyimpan; tidak ada riwayat/jejak audit per juri.
- **Karya contoh tidak dapat diedit atau dihapus permanen** dari dashboard — hanya disembunyikan/ditampilkan kembali (dan boleh dinilai). Server menolak `PUT`/`DELETE` untuk karya contoh dengan 400. Karya peserta dapat diedit dan dihapus.
- **Sesi berakhir** saat JWT kedaluwarsa (`JWT_EXPIRES_IN`, default 8 jam), cookie dihapus/diubah, akun dihapus/diubah role-nya di database, atau pengguna menekan **Keluar**. Permintaan berikutnya mendapat 401 → dashboard kembali ke login dengan notice "Sesi berakhir".

---

## Keamanan & Catatan Produksi

- **Rahasia hanya di `.env` server.** `JWT_SECRET`, `ADMIN_PASSWORD`, dan `DATABASE_URL` tidak pernah dikirim ke frontend dan tidak boleh memakai awalan `VITE_` (Vite hanya menyematkan variabel `VITE_*` ke bundel klien). `.env` sudah ada di `.gitignore`; `.env.example` sengaja dikosongkan dari nilai rahasia. Jangan pernah commit `.env` atau membagikan `JWT_SECRET`.
- **JWT di cookie HttpOnly.** Token tidak pernah dikirim di body respons, tidak disimpan di `localStorage`/`sessionStorage`, dan tidak dapat dibaca JavaScript halaman. Cookie memakai `SameSite=strict` (default), `Path=/api`, dan `Secure` di produksi. Di produksi, aplikasi **wajib dilayani lewat HTTPS** agar cookie `Secure` terkirim.
- **Ganti `JWT_SECRET` bila bocor** — semua sesi aktif otomatis tidak berlaku. Mengganti `ADMIN_PASSWORD` di `.env` lalu menjalankan `npm run seed` akan memperbarui hash password akun admin; sesi lama tetap valid sampai kedaluwarsa kecuali `JWT_SECRET` juga diganti.
- **CORS ketat + credentials.** Hanya origin di `FRONTEND_ORIGIN` yang diizinkan; wildcard `*` ditolak saat startup. Origin asing mendapat 403. Karena cookie memakai `SameSite=strict`/`lax`, frontend dan API pada produksi harus **satu site** (satu origin via `SERVE_FRONTEND=true` paling disarankan, atau subdomain pada registrable domain yang sama, mis. `app.example.com` + `api.example.com`). Menaruh frontend dan API di dua domain berbeda (mis. `vercel.app` + `railway.app`) akan membuat cookie sesi tidak terkirim pada request `fetch` lintas-site.
- **Perlindungan CSRF berlapis.** Selain `SameSite`, origin guard menolak `POST`/`PUT`/`PATCH`/`DELETE` dengan header `Origin` asing (hanya origin di `FRONTEND_ORIGIN` atau origin server sendiri yang lolos). Permintaan non-browser tanpa header `Origin` (mis. `curl`/health check) diizinkan, tetapi tetap tidak memiliki cookie korban.
- **Rate limit login.** Maksimal 5 percobaan gagal per 15 menit per IP (percobaan sukses tidak dihitung). Di belakang reverse proxy (Nginx, Railway, Render, dsb.), set `TRUST_PROXY` (mis. `1`) agar Express membaca IP klien dari `X-Forwarded-For` dengan benar — jika tidak, semua pengguna terlihat sebagai IP proxy yang sama. Rate limiter disimpan di memori proses (cukup untuk satu instance; untuk banyak instance gunakan store bersama seperti Redis).
- **Header keamanan & CSP (helmet).** Mode API murni mengirim CSP `default-src 'none'`; mode `SERVE_FRONTEND` mengirim CSP ketat yang hanya mengizinkan aset `'self'`, gambar `https://i.ytimg.com`, frame `https://www.youtube-nocookie.com`, dan `connect-src 'self'`. Bila frontend memanggil API di origin lain melalui `VITE_API_BASE_URL`, sesuaikan `connectSrc` di `server/app.js` agar origin API diizinkan.
- **Validasi & sanitasi server-side.** Semua payload divalidasi ulang di server (`server/utils/validation.js`): login (identifier tanpa karakter kontrol/zero-width, password 1–200 karakter), karya (1–12 nama masing-masing maks. 80 karakter, institusi 2–100 karakter, URL YouTube ketat & dinormalkan), penilaian (5 kriteria bilangan bulat 0–100, catatan maks. 500 karakter). Teks bebas dibersihkan dari tag HTML dan karakter kontrol/zero-width (`server/utils/sanitize.js`). Body JSON dibatasi 32 KB; JSON rusak → 400, terlalu besar → 413.
- **Query terparameterisasi.** Seluruh akses database di `server/db/repository.js` memakai prepared statement `better-sqlite3` dengan binding `?`; tidak ada string SQL yang disusun dari input pengguna. Constraint & `CHECK` di `schema.sql` menjadi lapis pertahanan terakhir (validitas JSON `members`, panjang field, format URL, rentang skor, role enum).
- **Akun non-admin (`juri`).** Role `juri` disediakan untuk menguji otorisasi: login berhasil tetapi seluruh endpoint admin & penilaian menolak dengan 403, dan frontend mengakhiri sesi tersebut.
- **Password hash bcrypt.** Cost default 12 (`BCRYPT_SALT_ROUNDS`, 10–15). Saat login dengan username tidak dikenal, server tetap menjalankan `bcrypt.compare` terhadap hash tiruan agar waktu respons tidak membocorkan keberadaan akun. Respons gagal selalu generik `"Username atau password salah."`.
- **Data yang dikembalikan ke publik sudah disaring.** Endpoint publik hanya mengembalikan karya dengan `is_hidden = 0` dan skor milik karya tampil, tanpa kolom internal seperti `scoredBy` atau `password_hash`. Data admin (`/api/admin/*`, `/api/auth/me`) hanya untuk role `admin` dan tidak pernah menyertakan `password_hash`.
- **Belum ada CAPTCHA atau moderasi otomatis.** Untuk acara publik berskala besar, pertimbangkan Cloudflare Turnstile di formulir kirim, rate limit tambahan untuk `POST /api/submissions`, dan backup berkala file SQLite (`data/padeco.db` beserta file `-wal`/`-shm` atau menggunakan `sqlite3 .backup`).
- **Tenggat pengumpulan** hanya indikator visual di frontend. Untuk menutup pengiriman otomatis, tambahkan pengecekan waktu di `POST /api/submissions` (mis. tolak bila `Date.now() > Date.parse(APP_CONFIG.deadlineIso)`).
- **Video YouTube** harus berstatus Publik atau Unlisted agar dapat diputar; video privat akan menampilkan thumbnail fallback dan iframe gagal memutar. Aplikasi tidak memanggil YouTube Data API sehingga tidak memerlukan API key.
- **Penilaian juri bersifat publik setelah disimpan.** Skor lima kriteria, total, rata-rata, waktu penilaian, dan catatan juri ditampilkan di modal detail peserta yang dapat diakses siapa pun (termasuk lewat tautan `#peserta-slug`) dan ikut terekspor di JSON admin. Catatan juri dibersihkan dari HTML, tetapi pastikan juri tidak menulis data sensitif di catatan.
- **Privasi data peserta:** nama dan asal sekolah ditampilkan publik di galeri dan modal detail peserta (termasuk tautan langsung yang dapat dibagikan). Sampaikan hal ini kepada peserta (sudah tercantum pada catatan di formulir).
- **`supabase/schema.sql` hanya referensi lama.** Backend aktif memakai SQLite (`server/db/schema.sql`); file Supabase tidak dipakai, tidak dijalankan, dan tidak dilengkapi autentikasi/RLS untuk alur admin baru. Jangan mencampur keduanya.

---

## Deploy

Backend Express dan frontend hasil build (`dist/`) dapat dijalankan dari **satu origin** (paling sederhana dan disarankan) atau dipisah.

### Opsi A — Satu origin (disarankan)

1. Di server (VPS, Railway, Render, Fly.io, dsb.), set environment: `NODE_ENV=production`, `JWT_SECRET` acak panjang, `FRONTEND_ORIGIN=https://domain-anda`, `DATABASE_URL=file:/path/absolut/data/padeco.db` (gunakan volume persisten), `ADMIN_USERNAME`/`ADMIN_EMAIL`/`ADMIN_PASSWORD`, dan `SEED_DEMO_DATA=false` untuk produksi tanpa data contoh. Aktifkan `TRUST_PROXY=1` bila di belakang reverse proxy.
2. Jalankan `npm ci`, `npm run build`, lalu `npm run start` (script `prestart` otomatis menjalankan seed idempoten sebelum server hidup). Dengan `NODE_ENV=production`, Express menyajikan `dist/` untuk `/`, `/admin`, dan rute SPA lain, serta seluruh `/api/*` dari origin yang sama — tidak ada CORS lintas origin dan cookie `SameSite=strict` langsung bekerja.
3. Pastikan HTTPS aktif (TLS di reverse proxy/penyedia) agar cookie `Secure` dikirim browser.
4. Backup berkas database SQLite secara berkala.

### Deploy ke Railway (satu origin)

Railway menjalankan build lalu `npm start`. Karena ada `prestart`, seed idempoten berjalan otomatis sebelum server hidup — akun admin dari variabel lingkungan selalu tersedia, termasuk pada database baru.

1. Buat service dari repositori proyek ini dengan **root directory = akar proyek**. Biarkan **Build Command** `npm run build` dan **Start Command** `npm start` (jangan diganti menjadi `node server/index.js`, agar `prestart` seed ikut berjalan).
2. Di tab **Variables**, isi:
   - `NODE_ENV=production`
   - `JWT_SECRET` — string acak minimal 32 karakter (jangan pakai nilai dari `.env` lokal)
   - `FRONTEND_ORIGIN` — origin publik persis seperti di **Settings → Networking → Public Networking**, mis. `https://web-padeco-production.up.railway.app` (tanpa slash akhir). Bila memakai lebih dari satu domain/custom domain, pisahkan dengan koma.
   - `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — kredensial admin yang di-seed. **Password yang berlaku saat login adalah nilai `ADMIN_PASSWORD` di Railway**, bukan yang ada di `.env` lokal.
   - `DATABASE_URL=file:/data/padeco.db`
   - `TRUST_PROXY=1` (Railway berada di belakang reverse proxy; tanpa ini rate limit membaca IP proxy)
   - `SEED_DEMO_DATA=false` untuk produksi tanpa 6 karya contoh (default `true`).
   - Jangan set `PORT`; Railway mengisinya otomatis.
3. Tambahkan **Volume** ke service dengan mount path `/data` (menu service → **Volumes** → *Add Volume*). Tanpa volume, file SQLite di container bersifat sementara: karya, penilaian, dan akun bisa hilang setiap redeploy/restart.
4. Generate domain di **Settings → Networking → Generate Domain** (atau pakai custom domain), lalu samakan nilainya dengan `FRONTEND_ORIGIN` dan deploy ulang.
5. Periksa **Deploy Logs**: harus ada baris `[seed] Akun admin ...` lalu `[PADECO] API server berjalan ...` dan `[PADECO] Origin frontend diizinkan: ...`.
6. Buka `https://<domain-railway-anda>/admin` dan login memakai `ADMIN_USERNAME` (atau `ADMIN_EMAIL`) + `ADMIN_PASSWORD` yang diset di Railway — pastikan tanda hubungnya hyphen biasa `-`, bukan en dash `–` (sering berubah saat menyalin dari chat/dokumen).

> Tanpa `prestart`, database baru hasil deploy hanya berisi skema kosong (tanpa akun admin) sehingga semua percobaan login dibalas 401 `"Username atau password salah."`. Bila `ADMIN_PASSWORD` di Railway diubah, redeploy/restart service agar seed memperbarui hash password di database.

> **Dockerfile / `.dockerignore`:** repositori ini tidak memiliki `Dockerfile` maupun `.dockerignore` (Railway memakai deteksi otomatis Railpack/Nixpacks dari root proyek). Bila Anda menambahkan Dockerfile sendiri, pastikan seluruh folder `server/` dan `dist/` ikut disalin — seed dan server tidak lagi membutuhkan folder `src/` (data contoh sudah berada di `server/db/` dan dimuat dinamis hanya saat `SEED_DEMO_DATA=true`).

### Opsi B — Frontend statis terpisah + API

1. Deploy backend Express seperti di atas (tanpa perlu menyajikan `dist/`; set `SERVE_FRONTEND=false`). Set `FRONTEND_ORIGIN` ke origin frontend (mis. `https://padeco.example.com`), dan `TRUST_PROXY` sesuai topologi.
2. Build frontend dengan `VITE_API_BASE_URL=https://api.example.com` (origin API penuh, tanpa slash akhir), lalu unggah `dist/` ke Vercel, Netlify, Cloudflare Pages, atau hosting statis lain.
3. **Aturan cookie lintas-origin:** `SameSite=strict`/`lax` hanya mengirim cookie bila frontend dan API berada pada **site yang sama** (satu origin, atau subdomain dari registrasi domain yang sama seperti `padeco.example.com` + `api.example.com`). Bila keduanya di domain berbeda, browser tidak akan mengirim cookie sesi pada `fetch` lintas-site — gunakan Opsi A atau subdomain satu domain.
4. Sesuaikan `connectSrc` CSP di `server/app.js` (mode `SERVE_FRONTEND=false` mengirim CSP API murni; CSP halaman publik diatur hosting frontend) dan pastikan header keamanan hosting frontend mengizinkan koneksi ke origin API.
5. Fallback SPA untuk `/admin` di hosting statis:
   - **Netlify** (`public/_redirects` atau pengaturan Redirects): `/*  /index.html  200`
   - **Vercel** (`vercel.json`): `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`
   - **Cloudflare Pages**: aturan fallback SPA sudah otomatis untuk proyek statis; jika tidak, gunakan `_redirects` yang sama seperti Netlify.
   - **GitHub Pages** (tanpa rewrite server): gunakan `#/admin`, atau salin `dist/index.html` menjadi `dist/admin/index.html` dan pastikan basis aset sesuai (`base` di `vite.config.js`).

> Dashboard admin dapat dibuka lewat `#/admin` di hosting statis apa pun tanpa rewrite. Ingat: keamanan sebenarnya ada di backend — frontend statis tidak menyimpan rahasia apa pun.

---

## Kredit & Lisensi

- **Logo & identitas PADECO 2026** — Fakultas Ilmu Komputer, Universitas Al-Khairiyah.
- **Video contoh** — film terbuka Blender Foundation dan kreator lain, digunakan hanya sebagai placeholder pratinjau.
- **Font** — Plus Jakarta Sans (SIL Open Font License), disertakan melalui Fontsource.
- **Ikon** — Lucide (ISC License).

Kode aplikasi ini dibuat untuk kebutuhan Portal Pengumpulan Karya PADECO 2026.
