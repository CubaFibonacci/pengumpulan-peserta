# PADECO 2026 — Portal Pengumpulan Karya

Portal pengumpulan karya digital untuk **PADECO (Pagelaran Design & Code) 2026**, kompetisi teknologi dan kreativitas digital yang diselenggarakan oleh **Program Studi Teknik Informatika, Fakultas Ilmu Komputer, Universitas Al-Khairiyah**, dengan tema _"Generasi Berkarakter, Wujudkan Semangat Lewat Karya Digital"_ dan batas pengumpulan **23 Desember 2026 pukul 23:59 WIB** (penutupan otomatis di server).

Portal ini merupakan versi ringkas pengumpulan karya berbasis tautan video: peserta mengisi lima kolom — nama tim/anggota, asal sekolah/instansi, tautan video YouTube, link repositori GitHub, dan link deployment/demo live — lalu karyanya langsung tampil di galeri publik. Setiap kartu karya dapat dibuka menjadi **modal detail peserta** berisi pemutar video, identitas tim, status penilaian juri, **Skor Akhir** final berskala 0–100 beserta rincian lima kriteria berbobot, catatan juri, serta tombol **Salin Tautan** ke tautan langsung `#peserta-slug`. Tampilan menggunakan palet navy (`#0A1D4B`) dan krem (`#F5F3EC`), logo resmi PADECO, serta tipografi Plus Jakarta Sans.

Tersedia juga **Dashboard Admin** di `/admin` (atau `#/admin`) untuk memantau statistik, mengelola karya, memberi **penilaian juri dua sesi** (Sesi 1 Kurasi: 3 kriteria, total bobot 60%; Sesi 2 Final: 5 kriteria, total bobot 100%), dan mengekspor data — lihat [Dashboard Admin](#dashboard-admin).

> **Status penyimpanan & keamanan:** data karya, penilaian juri, dan akun admin disimpan di **database SQLite di server** (folder `server/`, basis data `data/padeco.db`) dan diakses melalui REST API Express di `/api`. Login admin diverifikasi sepenuhnya di backend menggunakan **password hash bcrypt** dan sesi **JWT di cookie HttpOnly** — tidak ada token di `localStorage`/`sessionStorage`, tidak ada sandi atau pengecekan hak akses di kode frontend. Lihat [Alur Data & API](#alur-data--api) dan [Keamanan & Catatan Produksi](#keamanan--catatan-produksi).

---

## Daftar Isi

- [Fitur](#fitur)
- [Teknologi](#teknologi)
- [Menjalankan Proyek](#menjalankan-proyek)
- [Struktur Folder](#struktur-folder)
- [Konfigurasi Acara](#konfigurasi-acara)
- [Konfigurasi Server (.env)](#konfigurasi-server-env)
- [Catatan Data](#catatan-data)
- [Alur Data & API](#alur-data--api)
- [Dashboard Admin](#dashboard-admin)
  - [Akses & Login Admin](#akses--login-admin)
  - [Fitur Dashboard](#fitur-dashboard)
  - [Penilaian Karya (Juri)](#penilaian-karya-juri)
  - [Leaderboard & Rekap Hasil](#leaderboard--rekap-hasil)
  - [Diskualifikasi (DIS)](#diskualifikasi-dis)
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
- Lima kolom wajib:
  1. **Nama Anggota / Tim** — textarea yang langsung memecah nama berdasarkan baris baru, koma, atau titik koma; menampilkan chip nama yang dikenali; nama pertama (mis. nama tim) menjadi judul kartu, sisanya menjadi daftar anggota di bawahnya.
  2. **Asal Sekolah / Instansi**.
  3. **Link YouTube Karya**.
  4. **Link Repository GitHub** — placeholder `https://github.com/username/repo`.
  5. **Link Deployment / Demo Live** — placeholder `https://nama-aplikasi.vercel.app` (hosting apa pun, bukan `localhost`).
- **Validasi YouTube real-time**: menerima format `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `/embed/`, `/live/`, `m.youtube.com`, dan tautan tanpa `https://`. Menolak domain lain, playlist, ID tidak valid, spasi, dan skema berbahaya. URL dinormalkan menjadi `https://www.youtube.com/watch?v=VIDEO_ID`.
- **Validasi tautan GitHub & deployment real-time** (aturan sama dengan server): wajib diawali `http://`/`https://` dan tanpa spasi; link GitHub harus domain `github.com` dengan pola `owner/repo` (dinormalkan ke `https://github.com/owner/repo`); link deployment harus alamat domain publik yang valid (menolak `localhost` dan URL yang memuat username/password).
- **Pratinjau thumbnail** video otomatis saat tautan valid.
- Pesan error per kolom (bahasa Indonesia), fokus otomatis ke kolom tidak valid pertama, status tombol "Mengirim..." + spinner saat proses kirim.
- Validasi yang sama dijalankan ulang di server (`POST /api/submissions`); error validasi server (422) dipetakan kembali ke kolom terkait.
- Setelah berhasil: formulir direset, **toast** "Karya berhasil dikirim!" muncul dengan tombol **Lihat karya** yang menggulir dan menyorot kartu baru di galeri (filter galeri direset).

### Galeri Karya Peserta
- **Pencarian** berdasarkan nama anggota, nama tim, atau asal sekolah/instansi (tidak peka huruf besar/kecil dan diakritik).
- **Pengurutan**: Terbaru, Terlama, Nama A–Z.
- **Mode tampilan** kartu (grid) dan daftar (list).
- **Modal detail peserta** (tanpa rute baru): klik thumbnail, nama peserta, atau tombol **Detail** pada kartu — baik di mode kartu maupun daftar — untuk membuka dialog berisi identitas tim, pemutar video `youtube-nocookie.com` (tanpa autoplay) + tombol **Buka di YouTube**, status penilaian, rincian skor, catatan juri, dan tombol **Salin Tautan**.
- **Status penilaian publik**: karya yang sudah memiliki penilaian final Sesi 2 menampilkan **chip Skor Akhir** (`/100`, dibulatkan satu desimal) di pojok kanan atas kartu (warna mengikuti rentang nilai) dan modal berisi ringkasan **Skor Akhir / 100** berbobot, lima bar kriteria beserta label bobotnya (`role="progressbar"`), waktu penilaian, serta catatan juri Sesi 2 bila diisi. Karya yang belum dinilai menampilkan panel informasi **Belum Dinilai** di modal. Catatan & skor Sesi 1 (Kurasi) bersifat internal admin dan tidak pernah dikirim ke endpoint publik.
- **Tautan langsung peserta**: saat modal terbuka, URL diperbarui menjadi `#peserta-<slug>` (mis. `#peserta-tim-nusantara-creative`) tanpa menambah riwayat browser. Membuka atau menempel URL tersebut akan otomatis membuka modal peserta yang cocok setelah data selesai dimuat (fallback `#peserta-<id>` didukung); hash yang tidak dikenal atau karya tersembunyi tidak membuka modal. Menutup modal (tombol X, `Tutup`, klik backdrop, atau `Esc`) menghapus hash peserta, dan perubahan hash saat halaman terbuka langsung diikuti.
- Modal detail mendukung **kunci fokus**, mengembalikan fokus ke tombol pemicu, mengunci scroll halaman, dan beranimasi halus saat dibuka/ditutup (menghormati `prefers-reduced-motion`).
- Setiap kartu memiliki tautan **YouTube** yang membuka video di tab baru (`rel="noopener noreferrer"`).
- Kartu menampilkan tombol ringkas **Repository** (GitHub) dan **Live Demo** (deployment) yang membuka tab baru (`target="_blank" rel="noopener noreferrer"`) bila tautannya ada; karya lama yang belum mengisi tautan tidak menampilkan tombol tersebut.
- Badge **Baru** untuk karya yang dikirim dalam 24 jam terakhir.
- State lengkap: **loading skeleton**, **kosong** (belum ada karya), **tidak ditemukan** (pencarian kosong), dan **gagal memuat** (dengan tombol coba lagi).
- Thumbnail memakai fallback berlapis: `maxresdefault.jpg` → `hqdefault.jpg` → kartu gradien bermerek PADECO bila video tidak dapat diakses.

### Penyimpanan & Responsivitas
- Data karya dan penilaian berasal dari **server** (`GET /api/submissions` dan `GET /api/scores`) sehingga semua pengunjung dan perangkat melihat data yang sama.
- Statistik di hero dan galeri (jumlah karya, institusi, nama terdaftar) diperbarui otomatis mengikuti data server.
- Responsif untuk ponsel (mulai 320 px), tablet, dan desktop; mendukung `prefers-reduced-motion`.

### Dashboard Admin (ringkas)
- Dibuka lewat `/admin`, `#/admin`, atau tautan halus **Admin** di bagian bawah footer.
- **Login server-side**: username/email + password diverifikasi backend, sesi berupa **JWT di cookie HttpOnly** (tidak dapat dibaca JavaScript), berlaku 8 jam (dapat diatur), dan dicek ulang lewat `GET /api/auth/me` setiap halaman dimuat.
- **Ringkasan**: empat kartu statistik penilaian (**Total Karya Masuk**, **Sesi 1 Selesai**, **Final Selesai**, **Rata-rata Skor Final**), banner dengan pintasan **Beri Penilaian**, grafik pengumpulan 7 hari (WIB), lima institusi terbanyak, lima karya terbaru, dan hitung mundur tenggat.
- **Karya Peserta**: pencarian (nama, institusi, ID video, tautan, atau alasan DIS), **filter status** (`Semua`, `Aktif`, `Didiskualifikasi`), pengurutan, pagination, pratinjau video, tabel/kartu dengan kolom **Tautan** (Repository/Live Demo + tanda `-` bila kosong) dan kolom **Penilaian** (status `Belum Dinilai` / `Sesi 1 Selesai` / `Final Selesai` + skor Sesi 1 & Final `/100`), aksi **Diskualifikasi (DIS)** / **Pulihkan**, tambah/edit/hapus kiriman peserta, ekspor CSV (memuat kolom `Status` & `Alasan Diskualifikasi`).
- **Penilaian**: papan peringkat karya dengan pencarian, filter status (`Semua`, `Belum Dinilai`, `Sesi 1 Selesai`, `Final Selesai`, `Didiskualifikasi`), pengurutan, statistik penilaian, modal penilaian bertab **Sesi 1 (Kurasi)** dan **Sesi 2 (Final)** dengan skor berbobot real-time, serta opsi **Diskualifikasi Peserta** / **Batalkan Diskualifikasi** (wajib isi alasan) beserta badge `DIDISKUALIFIKASI (DIS)`.
- **Leaderboard**: panel peringkat **PADECO 2026** yang aktif/menonjol saat penilaian selesai — Top 5 sebagai kartu podium, tabel rekap **seluruh** peserta (cari, filter cabang/status, paginasi), filter mode **Final (Sesi 2)** / **Sesi 1 (Kurasi)**, toggle publikasi (`isLeaderboardPublished`, default `false`), serta ekspor CSV/JSON. Peserta berstatus **DIS** dikecualikan dari peringkat/Top 5 (label + alasan tetap tampil di rekap admin) dan tidak pernah muncul sebagai pemenang di leaderboard publik. Detail di [Leaderboard & Rekap Hasil](#leaderboard--rekap-hasil).
- **Pengaturan**: informasi acara, info akun & keamanan sesi, ekspor JSON (termasuk penilaian kedua sesi dan tautan karya)/CSV, serta hapus semua karya peserta beserta penilaiannya dengan konfirmasi ketik `HAPUS SEMUA KARYA` dan pengingat backup database/volume.
- **Toast** untuk umpan balik aksi: masuk, keluar, simpan/perbarui penilaian per sesi (total berbobot `/60` atau `/100` + skor sesi `/100`), kelola karya, ekspor, dan reset.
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

# 4. Buat/migrasi database SQLite secara aditif dan buat akun admin
#    (tanpa data contoh, tanpa menghapus data yang sudah ada)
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
| `npm run seed` | Script seed terpisah: menjalankan migrasi skema **aditif** (membuat tabel/indeks baru bila belum ada, menambah kolom `github_url`/`deployment_url` serta kolom status diskualifikasi `disqualified`/`disqualified_reason`/`disqualified_at`/`disqualified_by`, mem-backfill penilaian lama ke `session_scores` Sesi 2 tanpa menghapus data apa pun) + membuat/memperbarui akun admin dari `.env`. **Tidak** membuat data contoh. Idempoten — aman dijalankan ulang. |
| `npm run build` | Build produksi frontend ke folder `dist/`. |
| `npm run start` | Menjalankan server Express untuk produksi. Saat startup server hanya menjalankan `migrate()` (aditif, non-destruktif) lalu `listen`; **tidak** menjalankan seed otomatis sehingga aman untuk database produksi. Jalankan `npm run seed` secara terpisah bila perlu membuat/memperbarui akun admin. Bila `NODE_ENV=production` (atau `SERVE_FRONTEND=true`), server juga menyajikan `dist/` dari origin yang sama. |
| `npm run preview` | Pratinjau hasil build Vite (`http://localhost:4173`) — hanya frontend statis, tanpa API. |
| `npm run lint` | ESLint untuk seluruh proyek (frontend + backend). |
| `npm test` | Semua unit/integration test Vitest (frontend + backend). |

> **Catatan pengembangan:** Vite mem-proxy semua request `/api` ke `http://localhost:${PORT || 4000}` (dapat diubah dengan `VITE_API_PROXY_TARGET`), sehingga cookie sesi tetap **same-origin** di browser dan tidak memerlukan CORS saat development. Bila frontend dan backend dijalankan di origin berbeda, isi `FRONTEND_ORIGIN` di `.env` dengan origin frontend dan `VITE_API_BASE_URL` saat build (lihat [Konfigurasi Server (.env)](#konfigurasi-server-env)).

### Mode produksi satu origin (disarankan)

```bash
npm run build
# .env: NODE_ENV=production, JWT_SECRET=..., FRONTEND_ORIGIN=https://domain-anda
npm run seed   # sekali saja: buat akun admin (migrasi aditif juga berjalan di sini)
npm run start
```

Dengan `NODE_ENV=production`, Express otomatis menyajikan `dist/` (termasuk fallback SPA untuk `/admin`) dan memaksa cookie `Secure` (wajib HTTPS). Set `SERVE_FRONTEND=false` bila server hanya boleh melayani API. **Sebelum deploy/pembaruan ke database yang sudah berisi data, backup dulu berkas SQLite/volume** (lihat [Catatan Data](#catatan-data)).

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
│  │  ├─ schema.sql            # Tabel users, submissions (github_url & deployment_url), session_scores (2 sesi), arsip scores, settings + constraint
│  │  ├─ repository.js         # Query terparameterisasi (prepared statements) + mapping aman 2 sesi/fallback legacy
│  │  └─ seed.js               # Seed idempoten: hanya akun admin bcrypt dari .env (tanpa data contoh)
│  ├─ middleware/
│  │  ├─ auth.js               # requireAuth (verifikasi JWT cookie), requireAdmin (role), set/clear cookie
│  │  └─ security.js           # CORS allowlist + credentials, origin guard CSRF, rate limiter login
│  ├─ routes/
│  │  ├─ auth.js               # POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
│  │  ├─ public.js             # Endpoint publik: status (batas waktu + galeri), submissions, scores, penilaian publik, health
│  │  ├─ penilaian.js          # POST/PUT /api/penilaian/:submissionId body { session, scores, note } (wajib admin; payload lama = Sesi 2)
│  │  └─ admin.js              # /api/admin/* (seluruhnya wajib login + role admin; hapus massal wajib confirm)
│  ├─ scripts/
│  │  └─ seed.js               # CLI `npm run seed` (migrasi aditif + akun admin)
│  ├─ utils/
│  │  ├─ deadline.js           # Batas waktu pengumpulan: cek tutup, label WIB, status publik
│  │  ├─ leaderboard.js        # Perhitungan & pemeringkatan leaderboard (mode final/sesi 1, tie-breaker) + bentuk publik
│  │  ├─ links.js              # Validasi & normalisasi tautan GitHub & deployment (mandiri)
│  │  ├─ members.js            # Parser nama anggota/tim (mandiri, tanpa impor dari src/)
│  │  ├─ sanitize.js           # Pembersih teks (buang tag HTML, karakter kontrol/zero-width)
│  │  ├─ validation.js         # Validasi payload login, karya, penilaian 2 sesi + konfirmasi hapus massal
│  │  └─ youtube.js            # Validasi & normalisasi URL YouTube (mandiri, tanpa impor dari src/)
│  └─ tests/                   # Tes backend (Vitest + Supertest, DB in-memory)
│     ├─ auth.test.js          # Login/logout/me, JWT palsu/kedaluwarsa, role juri (403), rate limit
│     ├─ security.test.js      # CORS, CSRF origin guard, helmet, 401 endpoint sensitif, sanitasi XSS
│     ├─ works.test.js         # CRUD karya + tautan, penilaian 2 sesi + legacy, cascade
│     ├─ deadline.test.js      # Penutupan otomatis setelah batas waktu (403) + GET /api/status
│     ├─ gallery.test.js       # Visibilitas galeri publik (default tersembunyi) + toggle admin
│     ├─ leaderboard.test.js   # Leaderboard: peringkat & tie-breaker, mode sesi, toggle publikasi, proteksi data publik
│     ├─ links.test.js         # Validasi & normalisasi tautan GitHub/deployment
│     ├─ seed.test.js          # Seed hanya akun admin + migrasi aditif & backfill non-destruktif
│     └─ helpers.js            # Helper tes: DB in-memory + app Express
├─ src/
│  ├─ admin/
│  │  ├─ AdminApp.jsx             # Wrapper auth (checking/authenticated/unauthenticated) + AdminDashboard
│  │  ├─ AdminLogin.jsx           # Form username/email + password, notice sesi, mapping error
│  │  ├─ AdminOverview.jsx        # Statistik penilaian, grafik 7 hari, institusi, karya terbaru
│  │  ├─ AdminSubmissions.jsx     # Manajemen karya: filter, cari, urut, pagination, CSV
│  │  ├─ AdminSubmissionModal.jsx # Modal tambah/edit karya + validasi + pratinjau
│  │  ├─ AdminScoring.jsx         # Halaman penilaian: statistik 2 sesi, filter status, leaderboard final, tabel/kartu
│  │  ├─ AdminScoringModal.jsx    # Modal penilaian bertab Sesi 1 (Kurasi) & Sesi 2 (Final) + catatan
│  │  ├─ LeaderboardPanel.jsx     # Halaman leaderboard: Top 5, tabel lengkap, pencarian/filter/paginasi, toggle publikasi, ekspor
│  │  ├─ AdminSettings.jsx        # Info acara & akun, ekspor JSON (2 sesi)/CSV, hapus semua karya (konfirmasi ketik)
│  │  ├─ GalleryVisibilityPanel.jsx # Toggle tampilkan/sembunyikan galeri publik + dialog konfirmasi
│  │  ├─ ConfirmDialog.jsx        # Dialog konfirmasi aksi penting (opsional konfirmasi ketik teks)
│  │  ├─ adminAnalytics.js        # Statistik, deret 7 hari, peringkat institusi (+ test)
│  │  ├─ adminAnalytics.test.js
│  │  ├─ scoringFilters.js        # Baris penilaian 2 sesi, statistik, filter, leaderboard final (+ test)
│  │  ├─ scoringFilters.test.js
│  │  ├─ leaderboardFilters.js    # Filter/cari/hitung status leaderboard + ekspor CSV/JSON (+ test)
│  │  ├─ leaderboardFilters.test.js
│  │  ├─ submissionFilters.js     # Pencarian (termasuk tautan) + pengurutan (+ test)
│  │  ├─ submissionFilters.test.js
│  │  ├─ useAdminSubmissions.js   # State karya + penilaian admin dari API; 401/403 → onAuthError
│  │  ├─ useAdminLeaderboard.js   # State leaderboard admin (peringkat + status publikasi) dari API; 401/403 → onAuthError
│  │  ├─ useDialogFocusTrap.js    # Kunci fokus, Esc, kunci scroll untuk dialog
│  │  ├─ admin.css                # Gaya dasar, tombol, form, kerangka sidebar/topbar
│  │  ├─ admin-login.css          # Gaya halaman login admin (termasuk notice & loading sesi)
│  │  ├─ admin-overview.css       # Gaya halaman ringkasan
│  │  ├─ admin-submissions.css    # Gaya tabel/kartu manajemen karya
│  │  ├─ admin-scoring.css        # Gaya halaman & modal penilaian
│  │  ├─ admin-modal.css          # Gaya modal editor & dialog konfirmasi
│  │  ├─ admin-leaderboard.css    # Gaya halaman leaderboard (panel publikasi, Top 5 podium, tabel rekap)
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
│  │  ├─ ParticipantDetailModal.jsx # Modal detail peserta publik + tautan repo/live + skor + salin tautan
│  │  ├─ SubmissionCard.jsx    # Kartu karya (grid & list), chip skor, tautan repo/live, pemicu modal detail
│  │  ├─ SubmissionForm.jsx    # Formulir 5 kolom + validasi (YouTube/GitHub/deployment) + pratinjau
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
│  │  ├─ links.js              # Validasi & normalisasi tautan GitHub & deployment + test
│  │  ├─ members.js            # Parser nama anggota/tim + inisial avatar (frontend; server punya salinan sendiri)
│  │  ├─ pagination.js         # Nomor halaman dengan elipsis + test
│  │  ├─ scoring.js            # Kriteria & bobot 2 sesi, validasi/ringkasan skor berbobot, API legacy (frontend; server punya aturan sendiri)
│  │  ├─ slug.js               # Slug & hash peserta (#peserta-...) + test
│  │  └─ youtube.js            # Validasi & normalisasi URL YouTube + URL thumbnail (frontend; server punya salinan sendiri)
│  ├─ App.jsx                  # Komposisi halaman publik, modal detail peserta, sinkron hash, toast
│  ├─ Root.jsx                 # Pemilih tampilan publik/admin berdasarkan URL (hash peserta tetap publik)
│  ├─ index.css                # Token desain, gaya komponen publik & modal detail, animasi, reduced motion
│  └─ main.jsx                 # Entry point React
├─ supabase/
│  └─ schema.sql               # (Lama/opsional) skema Supabase — tidak dipakai backend Express
├─ data/                       # (Dibuat saat seed/migrasi, di-.gitignore) padeco.db + file WAL/SHM; di produksi arahkan ke volume persisten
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
  deadlineIso: '2026-12-23T23:59:59+07:00',
  deadlineLabel: '23 Desember 2026, 23:59 WIB',
  maxMembers: 12,
};
```

| Properti | Kegunaan |
| --- | --- |
| `eventName`, `organizer`, `theme` | Teks branding di header, footer, marquee, dan metadata. |
| `deadlineIso` | Target hitung mundur & deadline bawaan (ISO-8601 dengan offset `+07:00`, wajib karena server berjalan di UTC). Dipakai sebagai fallback bila `GET /api/status` gagal; status resmi ditentukan server. |
| `deadlineLabel` | Label tenggat yang ditampilkan di topbar, hero, panel panduan, dan footer (fallback; label resmi dari server memakai format `pukul ... WIB`). |
| `maxMembers` | Batas jumlah nama yang diproses dari satu kiriman (juga ditegakkan di validasi & constraint database). |

> **Catatan tenggat:** penutupan pengumpulan **ditegakkan di server**. Setelah `SUBMISSION_DEADLINE` terlewat, `POST /api/submissions` otomatis ditolak dengan **403** dan frontend mengganti formulir dengan pemberitahuan "Pengumpulan Karya Telah Ditutup". Galeri publik dan dashboard admin tetap dapat diakses. Atur deadline produksi lewat variabel `SUBMISSION_DEADLINE` di `.env`.

Konfigurasi acara tidak memuat sandi atau kunci penyimpanan — semuanya dikelola backend melalui `.env` dan database.

---

## Konfigurasi Server (.env)

Seluruh konfigurasi backend dibaca dari `.env` di root proyek (dimuat oleh `server/index.js` dan `server/scripts/seed.js`). Salin `.env.example` menjadi `.env`; **`.env` sudah tercantum di `.gitignore` dan tidak boleh di-commit**.

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `NODE_ENV` | – | `development` | `production` memaksa cookie `Secure` dan default `SERVE_FRONTEND=true`. |
| `PORT` | – | `4000` | Port server Express. Vite dev server otomatis mem-proxy `/api` ke port ini. |
| `DATABASE_URL` | – | `file:./data/padeco.db` | Lokasi file SQLite. Path relatif dihitung dari root proyek. Produksi **wajib** memakai path absolut di volume persisten, mis. `file:/data/padeco.db` (Railway) atau `file:/var/data/padeco.db`; server memberi peringatan saat startup bila `NODE_ENV=production` memakai `:memory:` atau path relatif. Backup berkas/volume sebelum deploy. |
| `FRONTEND_ORIGIN` | Ya (produksi) | `http://localhost:5173` (non-produksi) | Origin frontend yang diizinkan untuk CORS + credentials. Boleh lebih dari satu, pisahkan dengan koma. **Wildcard `*` ditolak** saat startup. |
| `SUBMISSION_DEADLINE` | – | `2026-12-23T23:59:59+07:00` | Batas waktu pengumpulan karya (ISO-8601). **Wajib memakai offset WIB `+07:00`** karena server produksi (mis. Railway) berjalan di UTC — tanpa offset, penutupan otomatis meleset 7 jam. Setelah lewat, `POST /api/submissions` ditolak dengan 403; `GET /api/status` mengembalikan `{ isClosed, deadline, deadlineLabel }`. |
| `JWT_SECRET` | **Ya** | – | Kunci penandatangan JWT (HS256), **minimal 32 karakter acak**. Buat dengan `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | – | `8h` | Masa berlaku sesi & `maxAge` cookie. Format `30m`, `4h`, `8h`, `1d`; dibatasi 5 menit–24 jam. |
| `COOKIE_SAMESITE` | – | `strict` | `strict` atau `lax`. |
| `COOKIE_SECURE` | – | `false` | Di `NODE_ENV=production` cookie **selalu** `Secure`. Di development biarkan `false` untuk `http://localhost`. |
| `BCRYPT_SALT_ROUNDS` | – | `12` | Biaya bcrypt (10–15, minimal 10). Dipakai saat seed dan hash tiruan login. |
| `ADMIN_USERNAME` | Ya (seed) | – | Username admin awal (3–50 karakter: huruf, angka, `.`, `_`, `-`). Hanya dipakai `npm run seed` (manual). |
| `ADMIN_EMAIL` | Ya (seed) | – | Email admin awal. Hanya dipakai `npm run seed` (manual). |
| `ADMIN_PASSWORD` | Ya (seed) | – | Password admin awal (minimal 8 karakter, maks. 72 byte). Di-hash bcrypt sebelum disimpan. Hanya dipakai `npm run seed` (manual). |
| `TRUST_PROXY` | – | mati | Jumlah hop reverse proxy tepercaya (mis. `1` di Nginx/Railway) agar `req.ip` dan rate limit membaca IP klien dengan benar. `true` diperlakukan sebagai `1`. |
| `SERVE_FRONTEND` | – | `true` saat `NODE_ENV=production`, selain itu `false` | `true` = Express juga menyajikan hasil build `dist/` (termasuk fallback SPA `/admin`) dari origin yang sama. |
| `COOKIE_NAME` | – | `padeco_admin_session` | Nama cookie sesi (opsional, 3–40 karakter aman). |
| `VITE_API_BASE_URL` | – | kosong | Hanya untuk frontend. Kosongkan bila frontend memanggil `/api` pada origin yang sama (proxy Vite / `SERVE_FRONTEND=true`). Diisi penuh (mis. `https://api.domain-anda`) bila frontend & API beda origin. |
| `VITE_API_PROXY_TARGET` | – | `http://localhost:${PORT}` | Hanya untuk Vite dev server: target proxy `/api`. |

Konfigurasi divalidasi saat startup (`server/config.js`); bila ada yang salah (mis. `JWT_SECRET` kosong/terlalu pendek, `FRONTEND_ORIGIN=*`), server berhenti dengan pesan yang jelas tanpa membocorkan rahasia.

---

## Catatan Data

- **Tidak ada data contoh/dummy.** Portal hanya menampilkan karya asli yang dikirim peserta. `npm run seed` (dijalankan **manual**) menjalankan migrasi skema aditif dan membuat/memperbarui akun admin dari variabel `.env` (`ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) — tidak pernah membuat karya, penilaian, atau skor bawaan. Saat server start (`npm run start` / `server:dev`), `migrate()` hanya membuat tabel/indeks yang belum ada, menambah kolom baru secara aditif, dan mem-backfill skor lama; server tidak memanggil seed otomatis dan tidak pernah menjalankan `TRUNCATE`, `DROP`, atau `DELETE` massal.
- **Galeri kosong ditangani dengan benar.** Sebelum ada kiriman, halaman galeri menampilkan **empty state** informatif ("Belum ada karya yang dikumpulkan") beserta tombol **Kumpulkan Karya**, bukan data palsu. Dashboard admin menampilkan empty state yang setara.
- **Migrasi aditif & backward-compatible (data lama tidak dihapus).** Saat `migrate()` berjalan (startup server maupun `npm run seed`):
  1. Tabel `users`, `submissions`, `scores`, `settings` dibuat bila belum ada. Kolom `github_url` dan `deployment_url` ditambahkan ke `submissions` hanya bila belum ada. Kolom status diskualifikasi `disqualified` (default `0`), `disqualified_reason`, `disqualified_at`, dan `disqualified_by` juga ditambahkan secara aditif ke `submissions` hanya bila belum ada — baris peserta lama otomatis berstatus aktif tanpa perubahan data. Baris pengaturan `public_gallery_enabled` dan `leaderboard_published` ditambahkan dengan `INSERT OR IGNORE` (keduanya default `'false'`).
  2. Tabel baru `session_scores` dibuat untuk menyimpan penilaian **Sesi 1 (Kurasi)** dan **Sesi 2 (Final)** secara terpisah (`PRIMARY KEY (submission_id, session)`).
  3. Baris `scores` lama yang valid (lima kriteria bilangan bulat 0–100) disalin ke `session_scores` sebagai **Sesi 2** dengan `INSERT OR IGNORE`; kolom `updated_at` mengambil nilai lama yang tersedia (fallback ke `submissions.updated_at`, `created_at`, atau waktu sekarang). Proses ini idempoten dan aman dijalankan berulang.
  4. Tabel `scores` lama **tetap utuh sebagai arsip**; baris demo lama, tabel `score_defaults`, indeks `idx_submissions_visibility`, dan kolom `is_demo`/`is_hidden` **tidak dihapus/dibuang** (kolom lama dibiarkan backward-compatible dan tidak dipakai kode baru). Baris `scores` lama yang tidak valid (mis. di luar rentang) juga dipertahankan namun tidak di-backfill; endpoint publik/admin mengabaikan baris legacy yang tidak valid.
  5. Tidak ada operasi destruktif pada data peserta, penilaian, maupun akun saat migrasi/startup.
- **Backup wajib sebelum deploy/pembaruan (terutama di Railway).** Sebelum menarik kode baru ke produksi, buat cadangan basis data yang konsisten:
  - **Dengan `sqlite3` (disarankan, aman saat server berjalan):**
    ```bash
    sqlite3 /data/padeco.db ".backup '/data/padeco-backup-$(date +%Y%m%d-%H%M%S).db'"
    ```
  - **Menyalin berkas saat server dihentikan:** salin `/data/padeco.db` **beserta** `padeco.db-wal` dan `padeco.db-shm` (bila ada) ke luar volume; menyalin `.db` saja saat WAL aktif dapat kehilangan transaksi terbaru.
  - Di **Railway**, unduh/cadangkan isi volume `/data` (atau gunakan volume snapshot/backup) sebelum redeploy, lalu simpan juga ekspor JSON dari **Pengaturan → Ekspor JSON lengkap** sebagai arsip tambahan.
  - Setelah backup, deploy baru akan menjalankan `migrate()` aditif saat startup; data lama otomatis di-backfill ke Sesi 2 tanpa dihapus.
- **Kueri manual (opsional).** Untuk memeriksa/memverifikasi migrasi lewat `sqlite3` tanpa mengubah data:
  ```sql
  -- Ringkasan penilaian dua sesi
  SELECT session, COUNT(*) AS total FROM session_scores GROUP BY session;

  -- Arsip skor lama tetap ada
  SELECT COUNT(*) FROM scores;

  -- Baris legacy valid yang berhasil di-backfill ke Sesi 2
  SELECT COUNT(*) FROM scores s
  JOIN session_scores ss
    ON ss.submission_id = s.submission_id AND ss.session = 2
  WHERE typeof(s.live_demo) = 'integer' AND s.live_demo BETWEEN 0 AND 100
    AND typeof(s.technical) = 'integer' AND s.technical BETWEEN 0 AND 100
    AND typeof(s.functionality) = 'integer' AND s.functionality BETWEEN 0 AND 100
    AND typeof(s.presentation) = 'integer' AND s.presentation BETWEEN 0 AND 100
    AND typeof(s.uiux) = 'integer' AND s.uiux BETWEEN 0 AND 100;

  -- Backup konsisten (jalankan di shell, bukan di dalam prompt SQL)
  -- sqlite3 /data/padeco.db ".backup '/data/padeco-backup.db'"
  ```
  > Catatan: SQLite tidak mendukung `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`. Karena itu jalur aman yang disarankan adalah `migrate()` (otomatis saat server start atau lewat `npm run seed`), yang memeriksa `PRAGMA table_info` lebih dulu sebelum menambah kolom. Jangan menjalankan `DROP`/`DELETE` manual pada database produksi tanpa backup.
- **Kiriman baru wajib mengisi link GitHub & deployment**; karya lama yang belum punya tautan mengembalikan `null` dan ditampilkan sebagai tanda `-` (tanpa tombol) di kartu, modal detail, tabel admin, dan ekspor.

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
| `GET` | `/api/status` | Status batas pengumpulan, galeri, & leaderboard: `{ data: { isClosed, deadline, deadlineLabel, serverTime, galleryPublished, leaderboardPublished } }`. Dipakai frontend agar sinkron dengan jam server dan status publikasi galeri/leaderboard. |
| `GET` | `/api/submissions` | Selama `public_gallery_enabled = 'false'` (default): `{ data: [], galleryPublished: false, count }` tanpa data peserta/tautan. Setelah dipublikasikan admin: `{ data: [...], galleryPublished: true, count }` berisi karya beserta `githubUrl`, `deploymentUrl`, penanda `isDisqualified`, serta `disqualifiedReason`/`disqualifiedAt` **bila** karya berstatus DIS (agar alasan asli dapat ditampilkan transparan di halaman publik; `disqualifiedBy` dan kolom internal lain tetap tidak dikirim). Tetap dapat diakses setelah pengumpulan ditutup. |
| `GET` | `/api/submissions/:id` | Detail satu karya tampil (termasuk `githubUrl`, `deploymentUrl`, dan `disqualifiedReason`/`disqualifiedAt` bila berstatus DIS); 404 bila tidak ada atau galeri sedang disembunyikan. |
| `POST` | `/api/submissions` | Kirim karya baru dari formulir publik. Body `{ members, institution, youtubeUrl, githubUrl, deploymentUrl }` (alias snake_case `github_url`/`deployment_url` diterima). Sukses 201 `{ data, galleryPublished }`; validasi gagal 422 `{ error, fieldErrors }`; **setelah `SUBMISSION_DEADLINE` terlewat → 403 `{ error, code: 'SUBMISSION_CLOSED', isClosed, deadline }`**; body > 32 KB → 413. Karya baru tidak tampil di galeri publik selama galeri disembunyikan. |
| `GET` | `/api/scores` | Seluruh penilaian **final Sesi 2** untuk karya yang tampil dalam bentuk publik lama `{ submissionId, scores (5 kriteria), note, updatedAt }` (fallback arsip `scores` valid bila belum ada Sesi 2); `{ data: [], galleryPublished: false }` saat galeri disembunyikan. Skor/catatan Sesi 1 tidak pernah dikirim. |
| `GET` | `/api/submissions/:id/penilaian` | Detail penilaian satu karya tampil dengan **status tiga kondisi**: `{ submissionId, status, scores, note, updatedAt, session1, session2 }`. `status` bernilai `'session1'` bila baru Sesi 1 (Kurasi) terisi (`scores: null`, `session1` memuat skor 3 kriteria), `'final'` bila Sesi 2 sudah terisi (skor akhir 5 kriteria + catatan juri), dan `null` bila belum dinilai sama sekali. Catatan Sesi 1 **tidak** pernah dikirim. 404 bila karya tidak ada atau galeri sedang disembunyikan. |
| `GET` | `/api/leaderboard` | Leaderboard publik (rekap hasil peserta). Selama `leaderboard_published = 'false'` (default): `{ data: [], leaderboardPublished: false }`. Setelah admin mempublikasikannya: `{ data: [...], disqualified: [...], leaderboardPublished: true }`. `data` berisi `{ submissionId, rank, members, leadName, institution, status, finalScore, createdAt }` (hanya skor final Sesi 2 — tanpa skor/catatan Sesi 1). **Peserta berstatus DIS selalu dikecualikan** dari `data` sehingga tidak pernah tampil sebagai pemenang/peringkat aktif; mereka dikembalikan terpisah di `disqualified` beserta alasan asli `disqualifiedReason`. |

#### Penilaian (wajib login + role `admin`)

| Method | Path | Keterangan |
| --- | --- | --- |
| `POST` | `/api/penilaian/:submissionId` | Simpan penilaian satu sesi (upsert). Body `{ session: 1 \| 2, scores, note? }`. **Sesi 1 (Kurasi)**: `scores: { liveDemo, functionality, uiux }` (3 kriteria, bobot 60%). **Sesi 2 (Final)**: `scores: { liveDemo, technical, functionality, presentation, uiux }` (5 kriteria, bobot 100%). Sukses 200 `{ data }` berupa data penilaian admin `{ submissionId, session1, session2, updatedAt }`. `session` bukan 1/2 → 422 dengan `fieldErrors.session`; kriteria tidak valid → 422 `fieldErrors`; karya tidak ada → 404. Payload lama 5 kriteria **tanpa** `session` tetap diterima dan diperlakukan sebagai Sesi 2. |
| `PUT` | `/api/penilaian/:submissionId` | Perbarui penilaian (upsert yang sama, body dan respons identik). Keduanya dilindungi `requireAuth` + `requireAdmin`. |

#### Admin internal (wajib login + role `admin`, prefix `/api/admin`)

| Method | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/api/admin/scores` | Semua penilaian admin bentuk 2 sesi `{ submissionId, session1, session2, updatedAt }` (fallback arsip `scores` valid dipetakan ke `session2`). |
| `GET` | `/api/admin/users` | Daftar akun internal (tanpa `password_hash`). |
| `GET` | `/api/admin/settings/gallery` | Status visibilitas galeri publik: `{ data: { galleryPublished } }`. |
| `PATCH` / `PUT` | `/api/admin/settings/gallery` | Ubah `public_gallery_enabled` di tabel `settings`. Body `{ enabled: true }` atau `{ enabled: false }`; 200 `{ data: { galleryPublished } }`; 422 bila nilai tidak valid. |
| `GET` | `/api/admin/settings/leaderboard` | Status publikasi leaderboard: `{ data: { leaderboardPublished } }`. |
| `PATCH` / `PUT` | `/api/admin/settings/leaderboard` | Ubah `leaderboard_published` di tabel `settings`. Body `{ enabled: true }`/`{ enabled: false }` (alias `published`/`leaderboardPublished` juga diterima); 200 `{ data: { leaderboardPublished } }`; 422 bila nilai tidak valid. |
| `GET` | `/api/admin/leaderboard` | Leaderboard & rekap hasil lengkap (seluruhnya wajib login+role admin). Query `?mode=final` (default) atau `?mode=session1` (Kurasi). Respons `{ data: { mode, generatedAt, summary, entries }, leaderboardPublished }`; `entries` memuat peringkat (dengan tie-breaker deterministik), identitas peserta, status, dan rincian kedua sesi (termasuk catatan internal). |
| `GET` | `/api/admin/submissions` | Seluruh karya (termasuk `githubUrl`/`deploymentUrl` + `updatedAt` + jejak audit diskualifikasi `isDisqualified`/`disqualifiedReason`/`disqualifiedAt`/`disqualifiedBy`) — tidak terpengaruh status galeri publik. |
| `POST` | `/api/admin/submissions` | Tambah karya dari dashboard (validasi sama dengan publik, termasuk tautan). 201 `{ data }`. |
| `PUT` | `/api/admin/submissions/:id` | Edit karya peserta (termasuk tautan). 404 bila tidak ada; 422 bila tidak valid. |
| `DELETE` | `/api/admin/submissions/:id` | Hapus permanen karya peserta (penilaiannya ikut terhapus via `ON DELETE CASCADE`). |
| `PATCH` / `POST` | `/api/admin/submissions/:id/disqualify` (alias `PATCH /api/submissions/:id/disqualify`) | **Diskualifikasi (DIS)** — tandai peserta **tanpa menghapus data apa pun**. Body `{ reason }` (wajib, 10–500 karakter setelah sanitasi); menyimpan `disqualified_reason`, `disqualified_at`, dan `disqualified_by` (id pelaku dari JWT admin). Sukses 200 `{ data }` (karya admin dengan `isDisqualified: true`); 404 bila karya tidak ada; 422 `fieldErrors.reason` bila alasan tidak valid; 409 bila sudah berstatus DIS (audit lama tidak ditimpa). |
| `PATCH` / `POST` | `/api/admin/submissions/:id/reinstate` (alias `PATCH /api/submissions/:id/reinstate`) | **Batalkan diskualifikasi** — kembalikan peserta ke status aktif tanpa menyentuh karya/penilaian lain. Sukses 200 `{ data }` (`isDisqualified: false`); 404 bila karya tidak ada; 409 bila peserta tidak sedang DIS. |
| `DELETE` | `/api/admin/participants` | Hapus semua karya peserta + penilaian Sesi 1/Sesi 2 + arsip `scores` (dalam satu transaksi). **Wajib body `{ confirm: 'HAPUS SEMUA KARYA' }`**; tanpa/salah → 422 `fieldErrors.confirm`. Sukses `{ data: { removed, removedScores } }` (`removedScores` = jumlah karya berpenilaian unik gabungan `session_scores` dan `scores`). |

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
  githubUrl: 'https://github.com/tim-baru/repo',    // URL ternormalisasi, atau null (karya lama)
  deploymentUrl: 'https://tim-baru.vercel.app',     // URL ternormalisasi, atau null (karya lama)
  isDisqualified: false,                            // true = berstatus DIS (didiskualifikasi)
  disqualifiedReason: null,                         // alasan DIS asli (publik & admin; null bila aktif)
  disqualifiedAt: null,                             // timestamp ISO saat ditandai DIS (publik & admin), atau null
  createdAt: '2026-12-20T05:00:00.000Z',            // ISO-8601
  // khusus respons admin:
  updatedAt: '2026-12-20T06:00:00.000Z',            // atau null
  disqualifiedBy: null                              // id admin/juri pelaku (dari JWT), atau null (tidak dikirim ke publik)
}
```

> **Status Diskualifikasi (DIS).** Diskualifikasi bersifat **flag/status**, bukan penghapusan: aksi ini hanya mengubah kolom `disqualified` + menyimpan `disqualified_reason`/`disqualified_at`/`disqualified_by`. Seluruh baris karya, penilaian (`session_scores`), dan arsip `scores` tetap utuh dan aksi dapat dibatalkan (`reinstate`). Endpoint publik mengirim `isDisqualified` beserta alasan asli `disqualifiedReason` (dan `disqualifiedAt`), tetapi **tidak** mengirim `disqualifiedBy` (id pelaku); peserta DIS dikecualikan dari peringkat/Top 5 dan tidak pernah tampil sebagai pemenang di Leaderboard publik, namun ditampilkan pada bagian **Peserta Didiskualifikasi (DIS)** beserta alasannya demi transparansi.

Penilaian disimpan per sesi di tabel `session_scores` (`PRIMARY KEY (submission_id, session)`, satu entri per karya per sesi), dihubungkan ke karya lewat `submission_id` dengan `ON DELETE CASCADE`. Tabel `scores` lama dipertahankan sebagai arsip (backfill non-destruktif ke Sesi 2) dan menjadi fallback baca bagi karya yang belum punya entri `session_scores`.

**Bentuk admin** (respons `GET /api/admin/scores`, `POST`/`PUT /api/penilaian/:submissionId`):

```js
{
  submissionId: 'sub-...',
  session1: {                                       // Sesi 1 — Kurasi (3 kriteria, total bobot 60%), atau null
    scores: {
      liveDemo: 92,                                 // Demonstrasi Live & Eksekusi Agen AI (bobot 30)
      functionality: 90,                            // Fungsionalitas & Stabilitas Aplikasi (bobot 20)
      uiux: 89                                      // UI/UX & Kesiapan Pengguna (bobot 10)
    },
    note: 'Catatan internal kurasi.',               // maks. 500 karakter setelah sanitasi (boleh kosong)
    updatedAt: '2026-12-20T02:30:00.000Z'
  },
  session2: {                                       // Sesi 2 — Final (5 kriteria, total bobot 100%), atau null
    scores: {
      liveDemo: 92,                                 // Demonstrasi Live & Eksekusi Agen AI (bobot 30)
      functionality: 90,                            // Fungsionalitas & Stabilitas Aplikasi (bobot 20)
      uiux: 89,                                     // UI/UX & Kesiapan Pengguna (bobot 10)
      technical: 88,                                // Penguasaan Teknis & Tanya Jawab (bobot 25)
      presentation: 87                              // Kualitas Presentasi & Pitch Deck 10 menit (bobot 15)
    },
    note: 'Catatan/feedback juri final.',           // maks. 500 karakter setelah sanitasi (boleh kosong)
    updatedAt: '2026-12-20T03:00:00.000Z'
  },
  updatedAt: '2026-12-20T03:00:00.000Z'             // terbaru dari entri sesi yang valid (atau null)
}
```

**Bentuk publik** (respons `GET /api/scores` dan `GET /api/submissions/:id/penilaian`) hanya memuat **skor final Sesi 2** dalam bentuk lama (fallback arsip `scores` valid bila Sesi 2 belum ada); Sesi 1 tidak pernah diekspos ke publik:

```js
{
  submissionId: 'sub-...',
  scores: {
    liveDemo: 92,
    technical: 88,
    functionality: 90,
    presentation: 87,
    uiux: 89
  },
  note: 'Catatan/feedback juri final.',
  updatedAt: '2026-12-20T03:00:00.000Z'
}
```

**Bobot & rumus skor** (disamakan di `src/utils/scoring.js` dan `server/utils/validation.js`):

| Sesi | Kriteria | Bobot | Total berbobot maks. | Skor skala 0–100 |
| --- | --- | --- | --- | --- |
| Sesi 1 (Kurasi) | Demonstrasi Live & Eksekusi Agen AI; Fungsionalitas & Stabilitas Aplikasi; UI/UX & Kesiapan Pengguna | 30; 20; 10 | 60 | `(liveDemo×30 + functionality×20 + uiux×10) / 60` |
| Sesi 2 (Final) | Demonstrasi Live & Eksekusi Agen AI; Fungsionalitas & Stabilitas Aplikasi; UI/UX & Kesiapan Pengguna; Penguasaan Teknis & Tanya Jawab; Kualitas Presentasi & Pitch Deck (10 menit) | 30; 20; 10; 25; 15 | 100 | `(liveDemo×30 + functionality×20 + uiux×10 + technical×25 + presentation×15) / 100` |

Total berbobot = `Σ(skor × bobot) / 100` (skala 0–60 untuk Sesi 1 dan 0–100 untuk Sesi 2); skor sesi = `total berbobot / maxWeight × 100`. Skor ditampilkan satu angka desimal gaya Indonesia (mis. `89,2`). Setiap kriteria wajib berupa **bilangan bulat 0–100** (`SCORE_MIN`–`SCORE_MAX`); Sesi 1 hanya menerima 3 kriteria tersebut (kolom `technical`/`presentation` NULL), Sesi 2 menerima 5 kriteria. Payload penilaian yang tidak valid ditolak server dengan **422** dan `fieldErrors` per kriteria/catatan/sesi (frontend memetakannya ke `ScoreValidationError`); karya yang tidak ada → **404**. Payload tanpa field `session` tetap diterima sebagai Sesi 2 demi kompatibilitas mundur.

**Sanitasi:** nama anggota, institusi, dan catatan juri dibersihkan server-side (`server/utils/sanitize.js`): normalisasi Unicode, membuang karakter kontrol/zero-width, membuang tag HTML dan tanda kurung sudut secara berulang (termasuk input bertumpuk seperti `<scr<script>ipt>`), lalu merapikan spasi. URL YouTube, tautan GitHub, dan tautan deployment divalidasi & dinormalkan dengan aturan yang sama seperti frontend (backend memakai salinan mandiri di `server/utils/youtube.js` & `server/utils/links.js`, frontend di `src/utils/youtube.js` & `src/utils/links.js`): domain GitHub wajib `github.com` dengan pola `owner/repo`, dan deployment harus domain publik (bukan `localhost`). Frontend merender teks sebagai teks React (tanpa `dangerouslySetInnerHTML`), dan server juga mengirim header CSP `script-src 'self'`.

### Aturan cascade & reset

- **Hapus satu karya peserta** (`DELETE /api/admin/submissions/:id`) menghapus baris `session_scores`, arsip `scores`, lalu `submissions` dalam satu transaksi (ditambah `ON DELETE CASCADE` di skema) sehingga tidak ada skor yatim.
- **Hapus semua karya peserta** (`DELETE /api/admin/participants`) mewajibkan konfirmasi eksplisit di body `{ confirm: 'HAPUS SEMUA KARYA' }`; server membalas **422** dengan `fieldErrors.confirm` bila teks tidak cocok. Saat cocok, seluruh baris `session_scores`, `scores`, dan `submissions` dihapus dalam satu transaksi, dan respons mengembalikan `{ removed, removedScores }` (jumlah karya & karya berpenilaian yang terhapus). Di UI, dialog konfirmasi meminta admin mengetik `HAPUS SEMUA KARYA` dan menampilkan peringatan untuk mem-backup database SQLite/volume terlebih dulu.
- Tidak ada operasi khusus demo (sembunyikan/tampilkan/reset) karena portal tidak menyimpan data contoh — seluruh karya di galeri adalah karya peserta asli, dan migrasi tidak pernah menghapus baris lama/demo secara otomatis.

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

Navigasi admin terdiri atas lima halaman (perpindahan halaman memakai state lokal di `AdminApp.jsx`, tanpa rute baru):

1. **Ringkasan**
   - Banner sambutan dengan tanggal panjang WIB, hitung mundur tenggat langsung (format `Sisa N hari · HH:MM:SS`), dan pintasan **Tambah Karya**, **Beri Penilaian** (membuka halaman Penilaian), serta **Kelola Semua Karya**.
   - Empat kartu statistik penilaian karya tampil: **Total Karya Masuk**, **Sesi 1 Selesai** (termasuk yang sudah lanjut final), **Final Selesai** (dengan persentase penyelesaian), dan **Rata-rata Skor Final** (skala 0–100 dari karya yang selesai Sesi 2).
   - Grafik batang **pengumpulan 7 hari terakhir** (termasuk hari ini, dihitung menurut WIB).
   - **Peringkat institusi** (5 teratas): variasi huruf besar/kecil dan spasi berlebih digabung sebagai satu institusi; ejaan yang lebih dulu muncul dipakai sebagai nama.
   - **Karya terbaru** (5 teratas) dengan thumbnail yang dapat diklik untuk memutar pratinjau video (memakai `VideoModal`).
2. **Karya Peserta**
   - Pencarian instan pada nama anggota, institusi, ID video, atau tautan (GitHub/deployment); pengurutan terbaru, terlama, nama A–Z/Z–A, dan institusi A–Z; tombol **Reset filter** dan info rentang hasil.
   - Tabel di layar ≥ 1180 px (dengan kolom **Tautan** berisi tombol Repository/Live Demo + tanda `-` bila kosong, serta kolom **Penilaian** berisi status `Belum Dinilai` / `Sesi 1 Selesai` / `Final Selesai` dan skor Sesi 1 & Final `/100`) dan kartu responsif di layar lebih kecil; pagination 8 karya per halaman yang otomatis kembali ke halaman 1 saat filter berubah.
   - Aksi: **putar** pratinjau, **tambah** karya peserta baru, **edit** karya peserta, dan **hapus** karya peserta (dengan dialog konfirmasi; penilaiannya ikut terhapus).
   - **Ekspor CSV** berisi daftar yang sedang terfilter dan terurut beserta tautan YouTube, repository GitHub, dan deployment (UTF-8 BOM, pemisah baris CRLF, aman untuk nama dengan koma/kutip/baris baru).
3. **Penilaian** — halaman pemberian skor juri; rincian di [Penilaian Karya (Juri)](#penilaian-karya-juri).
4. **Leaderboard** — panel peringkat **PADECO 2026** & rekap hasil **seluruh** peserta dengan toggle publikasi, Top 5, tabel lengkap (cari/filter/paginasi), dan ekspor CSV/JSON; rincian di [Leaderboard & Rekap Hasil](#leaderboard--rekap-hasil).
5. **Pengaturan**
   - Informasi acara (nama, penyelenggara, tema, tenggat) dan seksi **Keamanan & Akses** berisi info akun yang sedang masuk (username, email, role) serta penjelasan sesi cookie HttpOnly.
   - Ekspor data: **JSON** (`meta` dengan `totalRecords`, `totalScores`, `scoredWorks`, `storage: 'server'` + semua record karya termasuk `githubUrl`/`deploymentUrl` + array `scores` penilaian admin berisi `session1`/`session2`, bobot, skor, plus field kompatibel lama `scores`/`note`/`total`/`average` dari Sesi 2, `session1Score`, `finalScore`) dan **CSV karya** (termasuk kolom tautan GitHub & deployment).
   - **Zona berbahaya:** hapus semua karya peserta beserta penilaian Sesi 1/Sesi 2 (dialog konfirmasi mewajibkan mengetik `HAPUS SEMUA KARYA`; tombol aktif setelah teks sama persis) disertai pengingat backup database SQLite/volume Railway (`/data/padeco.db`).

Sidebar menampilkan lencana jumlah karya tampil di galeri pada menu **Karya Peserta** dan jumlah karya tampil yang belum dinilai pada menu **Penilaian** (mis. `06` dan `02`), plus info akun (username + email) dan status server di bagian bawah. Toast dipakai untuk umpan balik aksi: masuk ("Berhasil masuk"), keluar ("Berhasil keluar", tetap tampil di halaman login), simpan/perbarui penilaian ("Penilaian Sesi 1 (Kurasi) berhasil disimpan" / "Penilaian Sesi 2 (Final) diperbarui" beserta total berbobot `/60` atau `/100` dan skor sesi `/100`), kelola karya, dan ekspor.

Modal tambah/edit memakai aturan validasi yang sama dengan formulir publik (nama dipisah baris/koma, instansi 2–100 karakter, URL YouTube/GitHub/deployment yang dinormalisasi) dan menampilkan pratinjau thumbnail saat URL video valid. Dialog konfirmasi dan seluruh modal mendukung tombol `Escape`, kunci fokus, animasi keluar (`useModalTransition`), dan mengembalikan fokus ke pemicunya; drawer seluler ditutup lewat `Escape`, klik backdrop, tombol tutup, atau saat navigasi.

### Penilaian Karya (Juri)

Halaman **Penilaian** di dashboard admin dipakai dewan juri untuk memberi dan memperbarui skor karya dalam **dua sesi**: **Sesi 1 (Kurasi)** dengan 3 kriteria (total bobot 60%) dan **Sesi 2 (Final)** dengan 5 kriteria (total bobot 100%). Halaman ini tidak menambah rute baru — tetap di `/admin` atau `#/admin`. Skor Sesi 1 dan Sesi 2 disimpan terpisah di tabel `session_scores` sehingga menyimpan/memperbarui satu sesi tidak menimpa sesi lainnya.

- **Ringkasan statistik** (empat kartu): **Total Karya Masuk** (karya tampil), **Sesi 1 Selesai** (jumlah karya yang punya entri Sesi 1 beserta rata-rata skor Sesi 1), **Final Selesai** (jumlah karya dengan Sesi 2 beserta persentase penyelesaian), dan **Rata-rata Skor Final** (rata-rata skor final karya yang selesai Sesi 2, skala 0–100, format satu desimal gaya Indonesia seperti `85,1`).
- **Daftar karya**:
  - Tabel di layar ≥ 1280 px dengan kolom **Nama Anggota** (plus lencana peringkat `#1`, `#2`, … untuk karya yang sudah punya skor final), **Asal Sekolah / Instansi**, **Link YouTube** (tombol ringkas yang membuka video di tab baru), **Tautan Karya** (tombol Repo/Live + tanda `-` bila kosong), **Status Penilaian** (`Belum Dinilai` / `Sesi 1 Selesai` / `Final Selesai`), **Skor Sesi 1** (skor `/100` + total berbobot `/60`, atau `—`), **Skor Final (Sesi 2)** (skor `/100` + total berbobot `/100`, atau `—`), serta kolom **Aksi**.
  - Kartu responsif di layar < 1280 px dengan informasi yang sama.
  - Tab filter status **Semua**, **Belum Dinilai**, **Sesi 1 Selesai**, dan **Final Selesai** beserta jumlah masing-masing; pencarian instan pada nama anggota, institusi, catatan Sesi 1/Sesi 2, ID/URL YouTube, serta tautan GitHub/deployment; pengurutan **Skor Tertinggi** (bawaan, sekaligus papan peringkat: karya dengan skor final tampil lebih dulu diurutkan berdasarkan skor final lalu skor Sesi 1, disusul karya yang baru dinilai Sesi 1 berdasarkan skor Sesi 1, lalu yang belum dinilai), **Skor Terendah**, **Terbaru**, dan **Nama A–Z**; pagination 8 karya per halaman; tombol **Reset filter**; state loading, error, dan kosong.
  - Tombol aksi per karya: **Beri Nilai** (belum dinilai), **Lanjut Nilai** (baru Sesi 1, diarahkan ke tab Sesi 2), atau **Edit Nilai** (sudah final).
- **Modal penilaian**:
  - Di bagian atas modal terdapat tab **Sesi 1 (Kurasi)** dan **Sesi 2 (Final)** dengan ikon centang bila sesi tersebut sudah tersimpan. Tab awal otomatis **Sesi 2 (Final)** bila penilaian final sudah ada, selain itu **Sesi 1 (Kurasi)**.
  - **Sesi 1 (Kurasi)** menampilkan 3 kriteria resmi berbobot **60%** total, masing-masing dengan slider 0–100 dan input angka 0–100: **Demonstrasi Live & Eksekusi Agen AI** (bobot 30%), **Fungsionalitas & Stabilitas Aplikasi** (bobot 20%), dan **UI/UX & Kesiapan Pengguna** (bobot 10%). Ringkasan real-time menampilkan **Total Berbobot Sesi 1** (`/60`) dan **Skor Sesi 1** (`/100`).
  - **Sesi 2 (Final)** menampilkan semua 5 kriteria berbobot **100%** total: 3 kriteria bersama di atas ditambah **Penguasaan Teknis & Tanya Jawab** (bobot 25%) dan **Kualitas Presentasi & Pitch Deck (10 menit)** (bobot 15%). Tiga kriteria bersama otomatis di-prefill dari nilai Sesi 1 selama Sesi 2 belum tersimpan dan belum diubah manual, namun tetap dapat diedit bebas. Ringkasan real-time menampilkan **Total Berbobot Sesi 2** (`/100`) dan **Skor Akhir (Sesi 2)** (`/100`).
  - Nilai awal kriteria yang belum diisi adalah 75; saat mengedit, nilai dan catatan tersimpan per sesi langsung terisi.
  - **Catatan/feedback juri** opsional per sesi (maks. 500 karakter) dengan penghitung karakter. Catatan Sesi 1 bersifat **internal admin** (tidak tampil ke publik), sedangkan catatan Sesi 2 tampil di modal detail peserta publik. Server membersihkan tag HTML/karakter kontrol sebelum menyimpan.
  - Validasi klien: nilai kosong, desimal, atau di luar 0–100 ditolak dengan pesan per kriteria; fokus berpindah ke kolom tidak valid pertama dan penyimpanan diblokir. Server memvalidasi ulang payload (`session` wajib 1/2, kriteria sesuai sesi; 422 `fieldErrors` dipetakan kembali ke modal). Error penyimpanan ditampilkan di dalam modal dan sebagai toast "Gagal menyimpan penilaian".
  - Modal mendukung kunci fokus, `Escape`, klik backdrop, tombol tutup, dan animasi keluar; tombol simpan menampilkan status sibuk dan modal tidak dapat ditutup saat menyimpan.
- **Setelah disimpan**: `POST /api/penilaian/:submissionId` (baru) atau `PUT /api/penilaian/:submissionId` (edit) dengan body `{ session: 1 | 2, scores, note }` menyimpan sesi terkait ke database melalui `requireAuth` + `requireAdmin` dan mengembalikan data admin `{ submissionId, session1, session2, updatedAt }`. State admin, tabel, dan statistik langsung diperbarui; toast menampilkan "Penilaian Sesi 1 (Kurasi) berhasil disimpan" atau "Penilaian Sesi 2 (Final) diperbarui" beserta total berbobot dan skor sesi (mis. "Tim Pena Digital mendapat total berbobot 87,5/100 dan Skor Akhir (Sesi 2) 87,5/100."). Galeri publik hanya menampilkan **Skor Akhir** dari Sesi 2 (bila sudah ada) dan catatan Sesi 2. Bila sesi sudah tidak berlaku, server membalas 401/403 dan dashboard kembali ke login dengan notice. Payload lama 5 kriteria tanpa `session` tetap diterima server dan diperlakukan sebagai Sesi 2.

### Leaderboard & Rekap Hasil

Halaman **Leaderboard** (`src/admin/LeaderboardPanel.jsx`) menampilkan peringkat **PADECO 2026** sekaligus rekap hasil **seluruh** peserta. Peringkat dihitung server (`server/utils/leaderboard.js`) dan diambil dari endpoint admin `GET /api/admin/leaderboard` yang **dilindungi JWT admin**, sehingga konsisten untuk semua admin.

- **Toggle publikasi**: `isLeaderboardPublished` / `leaderboard_published` (default `false`). Selama belum dipublikasikan, `GET /api/leaderboard` hanya mengembalikan `{ data: [], leaderboardPublished: false }` sehingga peringkat **tidak bocor** ke publik. Admin mempublikasikan/menyembunyikan lewat tombol ber-dialog konfirmasi (`PATCH`/`PUT /api/admin/settings/leaderboard`). Status ini tersimpan **persisten** di tabel `settings` (database SQLite / Railway Volume), bukan state lokal.
- **Tampil di halaman publik**: saat `isLeaderboardPublished` bernilai `true`, komponen **Leaderboard** pada halaman utama (`src/components/LeaderboardSection.jsx`, data dari `GET /api/leaderboard` yang **tanpa JWT**) otomatis di-render di bawah galeri — menampilkan **Top 5** sebagai kartu podium beserta **daftar seluruh peserta lainnya** (peserta berstatus **DIS** dikecualikan sepenuhnya).
- **Top 5**: lima peserta teratas tampil sebagai kartu podium khusus (juara 1–3 berwarna emas/perak/perunggu); juara 1 tampil lebih menonjol.
- **Rekap lengkap**: seluruh peserta (bukan hanya Top 5) tampil dalam tabel di layar lebar & daftar kartu di layar kecil, memuat **peringkat**, nama tim/peserta, asal instansi, **skor Sesi 1 (Kurasi)**, **skor Final Sesi 2**, dan **badge status** (`Belum Dinilai`/`Sesi 1 Selesai`/`Final Selesai`).
- **Pencarian** nama/anggota/asal instansi, **filter status** (`Semua`, `Final Selesai`, `Sesi 1 Selesai`, `Belum Dinilai`, `Didiskualifikasi`) beserta jumlah per status, serta **paginasi** 10 peserta per halaman (kembali ke halaman 1 saat filter berubah).
- **Filter mode peringkat**: **Final (Sesi 2)** — peringkat akhir, mengutamakan peserta berstatus **Final Selesai** — dan **Sesi 1 (Kurasi)**.
- **Urutan & tie-breaker deterministik**: skor tertinggi lebih dulu, lalu skor kriteria **Demonstrasi Live & Eksekusi Agen AI** (`liveDemo`) tertinggi, lalu **waktu submit paling awal**, lalu ID karya. Peserta yang belum lengkap tetap tampil dengan `rank: null` dan badge statusnya.
- **Pengecualian peserta DIS**: peserta berstatus **DIDISKUALIFIKASI (DIS)** selalu mendapat `rank: null`, tidak pernah masuk **Top 5**, dan tidak pernah dikirim ke leaderboard publik — namun tetap tampil di tabel/kartu rekap admin dengan badge `DIDISKUALIFIKASI (DIS)` beserta tooltip alasan agar transparan saat audit.
- **Penanda "aktif/menonjol"**: saat seluruh peserta sudah memiliki skor final Sesi 2, panel menampilkan banner **"Penilaian selesai"**, tombol publikasi disorot, dan menu **Leaderboard** di sidebar diberi sorotan khusus.
- **Ekspor**: tombol **Export CSV** & **Export JSON** mengunduh rekap **seluruh** peserta (`padeco-2026-leaderboard-YYYY-MM-DD.csv` / `.json`) berisi peringkat, skor kedua sesi, status, identitas peserta, serta kolom **Status Peserta** (`Aktif`/`DIDISKUALIFIKASI (DIS)`) & **Alasan Diskualifikasi**.

### Diskualifikasi (DIS)

Fitur **Diskualifikasi** menandai peserta bermasalah **tanpa menghapus atau mengubah data peserta/penilaian** (anti-destruktif). Status disimpan sebagai flag di tabel `submissions`:

- **Menandai DIS**: tombol **Diskualifikasi** tersedia di halaman **Karya Peserta** (ikon `Ban` per baris/kartu) dan di **modal penilaian juri**. Sebuah dialog konfirmasi mewajibkan pengisian **Alasan Diskualifikasi** (min. 10 karakter) dengan **isian cepat** opsional (mis. pelanggaran aturan periode pengerjaan 17–23 Desember 2026, indikasi plagiat, dsb.).
- **Jejak audit**: server menyimpan `disqualified_reason` (alasan), `disqualified_at` (timestamp ISO), dan `disqualified_by` (id admin/juri dari klaim JWT) — semua tersimpan permanen di database/volume. Alasan ditampilkan sebagai tooltip pada badge DIS.
- **Batalkan Diskualifikasi**: tombol **Pulihkan** (ikon `Undo2`) mengembalikan peserta ke status aktif dengan konfirmasi eksplisit; seluruh jejak audit DIS dibersihkan dari status, sedangkan data karya & penilaian tetap utuh.
- **Filter status**: halaman Karya Peserta & Penilaian menambah tab **Didiskualifikasi**; halaman Leaderboard menambah tab **Didiskualifikasi** pada filter status.
- **Dampak penilaian**: peserta DIS dikecualikan dari peringkat **Top 5** dan kandidat juara (baik Sesi 1 maupun Final) dan **tidak pernah** tampil sebagai pemenang di leaderboard publik; mereka ditampilkan terpisah di bagian **Peserta Didiskualifikasi (DIS)** (leaderboard publik, galeri, dan modal detail) beserta alasan aslinya `disqualifiedReason`, tanpa membuka identitas pelaku `disqualifiedBy`.
- **Ekspor rekap**: kolom **Status** & **Alasan Diskualifikasi** disertakan pada CSV karya dan kolom **Status Peserta** & **Alasan Diskualifikasi** pada ekspor CSV/JSON leaderboard.

### Operasi Data Admin

Komponen admin tidak memanggil `fetch` secara langsung; semuanya melewati facade `src/services/submissionService.js` yang memanggil REST API:

| Fungsi (`submissionService.js`) | Kegunaan | Endpoint |
| --- | --- | --- |
| `listSubmissions()` | Baca karya tampil untuk galeri publik | `GET /api/submissions` |
| `createSubmission(payload)` | Tambah karya (dipakai publik & admin) | `POST /api/submissions` |
| `listScoreRecords()` | Baca penilaian final Sesi 2 untuk karya tampil (bentuk publik) | `GET /api/scores` |
| `fetchPublicScore(submissionId)` | Detail penilaian final Sesi 2 satu karya tampil | `GET /api/submissions/:id/penilaian` |
| `listAdminSubmissions()` | Baca seluruh karya (beserta tautan GitHub/deployment) | `GET /api/admin/submissions` |
| `listAdminScoreRecords()` | Baca semua penilaian admin dua sesi (`session1` & `session2`) | `GET /api/admin/scores` |
| `addAdminSubmission(payload)` | Tambah karya dari dashboard | `POST /api/admin/submissions` |
| `updateSubmission(id, payload)` | Edit karya peserta (`createdAt` dipertahankan) | `PUT /api/admin/submissions/:id` |
| `deleteSubmission(id)` | Hapus permanen karya peserta beserta penilaian Sesi 1/Sesi 2 & arsip `scores` | `DELETE /api/admin/submissions/:id` |
| `disqualifySubmission(id, reason)` | Tandai peserta **DIS** (flag status + jejak audit, tanpa hapus data); memetakan 422 ke `DisqualificationValidationError` | `PATCH /api/admin/submissions/:id/disqualify` |
| `reinstateSubmission(id)` | Batalkan diskualifikasi (kembalikan peserta ke status aktif, tanpa hapus data) | `PATCH /api/admin/submissions/:id/reinstate` |
| `saveScoreRecord(submissionId, payload, { isUpdate })` | Simpan/perbarui (upsert) satu sesi penilaian; body `{ session: 1 \| 2, scores, note? }`; memetakan 422 ke `ScoreValidationError` | `POST` (baru) / `PUT` (edit) `/api/penilaian/:submissionId` |
| `clearUserSubmissions()` | Hapus semua karya peserta beserta penilaiannya (mengirim body `{ confirm: 'HAPUS SEMUA KARYA' }`) | `DELETE /api/admin/participants` |
| `fetchAdminLeaderboard({ mode })` | Baca leaderboard & rekap hasil lengkap (peringkat + ringkasan). `mode` `'final'` (default) atau `'session1'` | `GET /api/admin/leaderboard?mode=...` |
| `fetchLeaderboardSettings()` | Baca status publikasi leaderboard | `GET /api/admin/settings/leaderboard` |
| `updateLeaderboardPublished(enabled)` | Publikasikan/sembunyikan leaderboard dari publik | `PATCH /api/admin/settings/leaderboard` |
| `fetchPublicLeaderboard()` | Baca leaderboard publik (kosong bila belum dipublikasikan) | `GET /api/leaderboard` |

Nama berkas ekspor memakai tanggal WIB: `padeco-2026-karya-YYYY-MM-DD.csv` (CSV karya, dipakai di halaman Karya Peserta maupun Pengaturan) dan `padeco-2026-data-YYYY-MM-DD.json` (JSON lengkap; array `scores` memuat `submissionId`, `session1`/`session2` berisi `scores`, `note`, `updatedAt`, `weighted`, `maxWeight`, `total`, `score`, ditambah field kompatibel format lama `scores`, `note`, `total`, `average` dari Sesi 2 serta `session1Score`, `finalScore`, `updatedAt`).

### Perilaku & Batasan Dashboard

- **Autentikasi & otorisasi sepenuhnya di server.** Frontend hanya menampilkan/menyembunyikan UI berdasarkan jawaban `/api/auth/me` dan status 401/403 dari endpoint API. Menyembunyikan elemen di browser bukan kontrol keamanan — setiap endpoint admin dan penilaian tetap memeriksa JWT dan role `admin` di backend.
- **Data tersimpan di server.** Semua perubahan admin (karya, penilaian, hapus) langsung ditulis ke database SQLite dan terlihat oleh semua pengunjung galeri publik.
- **Dua sesi penilaian per karya.** Skor Sesi 1 (Kurasi, 3 kriteria) dan Sesi 2 (Final, 5 kriteria) disimpan terpisah di tabel `session_scores` (`PRIMARY KEY (submission_id, session)`, upsert per sesi) dengan `scored_by` mencatat akun admin terakhir yang menyimpan; tidak ada riwayat/jejak audit per juri. Menyimpan Sesi 1 tidak mengubah Sesi 2 dan sebaliknya. Tabel `scores` lama dipertahankan utuh sebagai arsip dan fallback baca Sesi 2; skor publik hanya berasal dari Sesi 2 (dengan fallback arsip `scores` valid).
- **Karya peserta dapat diedit dan dihapus permanen** dari dashboard; menghapus karya ikut menghapus penilaian Sesi 1, Sesi 2, dan arsip `scores` dalam satu transaksi.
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
- **Validasi & sanitasi server-side.** Semua payload divalidasi ulang di server (`server/utils/validation.js`): login (identifier tanpa karakter kontrol/zero-width, password 1–200 karakter), karya (1–12 nama masing-masing maks. 80 karakter, institusi 2–100 karakter, URL YouTube ketat & dinormalkan), penilaian dua sesi (`session` wajib 1/2; Sesi 1: 3 kriteria, Sesi 2: 5 kriteria, masing-masing bilangan bulat 0–100; catatan maks. 500 karakter; payload lama tanpa `session` diperlakukan sebagai Sesi 2), serta konfirmasi hapus massal `confirm: 'HAPUS SEMUA KARYA'`. Teks bebas dibersihkan dari tag HTML dan karakter kontrol/zero-width (`server/utils/sanitize.js`). Body JSON dibatasi 32 KB; JSON rusak → 400, terlalu besar → 413.
- **Query terparameterisasi.** Seluruh akses database di `server/db/repository.js` memakai prepared statement `better-sqlite3` dengan binding `?`; tidak ada string SQL yang disusun dari input pengguna. Constraint & `CHECK` di `schema.sql` menjadi lapis pertahanan terakhir (validitas JSON `members`, panjang field, format URL, rentang skor, role enum).
- **Akun non-admin (`juri`).** Role `juri` disediakan untuk menguji otorisasi: login berhasil tetapi seluruh endpoint admin & penilaian menolak dengan 403, dan frontend mengakhiri sesi tersebut.
- **Password hash bcrypt.** Cost default 12 (`BCRYPT_SALT_ROUNDS`, 10–15). Saat login dengan username tidak dikenal, server tetap menjalankan `bcrypt.compare` terhadap hash tiruan agar waktu respons tidak membocorkan keberadaan akun. Respons gagal selalu generik `"Username atau password salah."`.
- **Data yang dikembalikan ke publik sudah disaring.** Endpoint publik hanya mengembalikan kolom publik karya (termasuk `githubUrl`/`deploymentUrl`) dan skor milik karya tampil, tanpa kolom internal seperti `scoredBy` atau `password_hash`. Data admin (`/api/admin/*`, `/api/auth/me`) hanya untuk role `admin` dan tidak pernah menyertakan `password_hash`.
- **Galeri publik tersembunyi selama tahap penilaian.** Tabel `settings` (SQLite, permanen di volume) menyimpan `public_gallery_enabled` dengan default `'false'`. Selama `false`, `GET /api/submissions` hanya mengembalikan `{ data: [], galleryPublished: false, count }`, detail karya & penilaian publik membalas 404, dan `/api/scores` kosong — nama, video, serta tautan peserta tidak pernah dikirim ke publik. Admin tetap melihat semua karya di dashboard dan dapat menampilkan galeri lewat tombol **Tampilkan Galeri ke Publik** (dengan dialog konfirmasi) atau `PATCH /api/admin/settings/gallery`.
- **Leaderboard tidak bocor sebelum waktunya.** Tabel `settings` juga menyimpan `leaderboard_published` (default `'false'`). Selama `false`, `GET /api/leaderboard` hanya membalas `{ data: [], leaderboardPublished: false }` — peringkat, nama, dan skor peserta tidak dikirim ke publik. Endpoint leaderboard admin (`GET /api/admin/leaderboard`) dan toggle publikasinya (`PATCH`/`PUT /api/admin/settings/leaderboard`) dilindungi `requireAuth` + `requireAdmin`; endpoint publik hanya berisi skor final Sesi 2 (tanpa skor/catatan Sesi 1).
- **Belum ada CAPTCHA atau moderasi otomatis.** Untuk acara publik berskala besar, pertimbangkan Cloudflare Turnstile di formulir kirim, rate limit tambahan untuk `POST /api/submissions`, dan backup berkala file SQLite (`data/padeco.db` beserta file `-wal`/`-shm` saat server dihentikan, atau `sqlite3 .backup`) / volume Railway sebelum setiap deploy.
- **Tenggat pengumpulan ditegakkan di server.** `SUBMISSION_DEADLINE` (default `2026-12-23T23:59:59+07:00`, offset WIB wajib) diperiksa di `POST /api/submissions`; setelah lewat, kiriman ditolak **403** dengan pesan jelas. Frontend membaca status resmi dari `GET /api/status` (bukan hanya jam perangkat), lalu mengganti formulir dengan pemberitahuan \"Pengumpulan Karya Telah Ditutup\". Galeri publik (`GET /api/submissions`) dan dashboard admin (termasuk tambah/edit/hapus karya) tetap berfungsi.
- **Video YouTube** harus berstatus Publik atau Unlisted agar dapat diputar; video privat akan menampilkan thumbnail fallback dan iframe gagal memutar. Aplikasi tidak memanggil YouTube Data API sehingga tidak memerlukan API key.
- **Penilaian final juri bersifat publik setelah disimpan.** Skor final Sesi 2 (lima kriteria berbobot, **Skor Akhir / 100**), waktu penilaian, dan catatan Sesi 2 ditampilkan di modal detail peserta yang dapat diakses siapa pun (termasuk lewat tautan `#peserta-slug`) dan ikut terekspor di JSON admin. Skor & catatan **Sesi 1 (Kurasi) bersifat internal admin** — tersimpan di database dan hanya dikembalikan endpoint admin, tidak pernah dikirim ke endpoint publik. Catatan juri dibersihkan dari HTML, tetapi pastikan juri tidak menulis data sensitif di catatan.
- **Privasi data peserta:** nama dan asal sekolah ditampilkan publik di galeri dan modal detail peserta (termasuk tautan langsung yang dapat dibagikan) setelah galeri dipublikasikan admin. Selama galeri disembunyikan, data tersebut tidak dikirim ke publik. Sampaikan hal ini kepada peserta (sudah tercantum pada catatan di formulir).
- **`supabase/schema.sql` hanya referensi lama.** Backend aktif memakai SQLite (`server/db/schema.sql`); file Supabase tidak dipakai, tidak dijalankan, dan tidak dilengkapi autentikasi/RLS untuk alur admin baru. Jangan mencampur keduanya.

---

## Deploy

Backend Express dan frontend hasil build (`dist/`) dapat dijalankan dari **satu origin** (paling sederhana dan disarankan) atau dipisah.

### Opsi A — Satu origin (disarankan)

1. Di server (VPS, Railway, Render, Fly.io, dsb.), set environment: `NODE_ENV=production`, `JWT_SECRET` acak panjang, `FRONTEND_ORIGIN=https://domain-anda`, `DATABASE_URL=file:/path/absolut/data/padeco.db` (gunakan volume persisten), dan `ADMIN_USERNAME`/`ADMIN_EMAIL`/`ADMIN_PASSWORD`. Aktifkan `TRUST_PROXY=1` bila di belakang reverse proxy.
2. **Backup dulu** berkas SQLite/volume yang sudah ada (lihat [Catatan Data](#catatan-data)).
3. Jalankan `npm ci`, `npm run build`, `npm run seed` (sekali, manual — membuat/memperbarui akun admin; migrasi aditif juga berjalan di sini), lalu `npm run start`. Saat startup server hanya menjalankan `migrate()` aditif (tidak ada `prestart`/seed otomatis dan tidak ada operasi hapus data). Dengan `NODE_ENV=production`, Express menyajikan `dist/` untuk `/`, `/admin`, dan rute SPA lain, serta seluruh `/api/*` dari origin yang sama — tidak ada CORS lintas origin dan cookie `SameSite=strict` langsung bekerja.
4. Pastikan HTTPS aktif (TLS di reverse proxy/penyedia) agar cookie `Secure` dikirim browser.
5. Backup berkas database SQLite secara berkala (mis. `sqlite3 /path/data/padeco.db ".backup '/path/backup-padeco-YYYYMMDD.db'"`), terutama sebelum setiap deploy/pembaruan.

### Deploy ke Railway (satu origin)

Railway menjalankan build (`npm run build`) lalu start (`npm start`). Saat startup, server menjalankan `migrate()` **aditif** (membuat tabel `session_scores`, menambah kolom tautan bila belum ada, dan mem-backfill penilaian lama ke Sesi 2 tanpa menghapus data). Karena tidak ada `prestart`, akun admin dibuat/diperbarui dengan menjalankan `npm run seed` secara manual (lihat langkah 6).

1. Buat service dari repositori proyek ini dengan **root directory = akar proyek**. Biarkan **Build Command** `npm run build` dan **Start Command** `npm start` (atau `npm run seed && npm run start` bila ingin akun admin dari env otomatis dibuat/diperbarui saat start — seed idempoten dan hanya menyentuh akun admin).
2. Di tab **Variables**, isi:
   - `NODE_ENV=production`
   - `JWT_SECRET` — string acak minimal 32 karakter (jangan pakai nilai dari `.env` lokal)
   - `FRONTEND_ORIGIN` — origin publik persis seperti di **Settings → Networking → Public Networking**, mis. `https://web-padeco-production.up.railway.app` (tanpa slash akhir). Bila memakai lebih dari satu domain/custom domain, pisahkan dengan koma.
   - `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — kredensial admin yang di-seed. **Password yang berlaku saat login adalah nilai `ADMIN_PASSWORD` di Railway**, bukan yang ada di `.env` lokal.
   - `DATABASE_URL=file:/data/padeco.db`
   - `TRUST_PROXY=1` (Railway berada di belakang reverse proxy; tanpa ini rate limit membaca IP proxy)
   - Jangan set `PORT`; Railway mengisinya otomatis.
3. Tambahkan **Volume** ke service dengan mount path `/data` (menu service → **Volumes** → *Add Volume*). Tanpa volume, file SQLite di container bersifat sementara: karya, penilaian, dan akun bisa hilang setiap redeploy/restart.
4. **Backup volume sebelum deploy/pembaruan** (wajib bila sudah ada data peserta): hentikan service bila memungkinkan lalu salin `/data/padeco.db` beserta `padeco.db-wal` dan `padeco.db-shm`, atau jalankan `sqlite3 /data/padeco.db ".backup '/data/padeco-backup.db'"` lewat Railway Shell / volume snapshot, lalu unduh cadangannya ke luar Railway.
5. Generate domain di **Settings → Networking → Generate Domain** (atau pakai custom domain), lalu samakan nilainya dengan `FRONTEND_ORIGIN` dan deploy ulang.
6. Jalankan `npm run seed` sekali secara manual untuk database baru / saat ingin menyinkronkan akun admin dari `ADMIN_PASSWORD` (mis. lewat Railway Shell atau Start Command `npm run seed && npm run start`). Periksa **Deploy Logs**: bila seed dijalankan akan ada baris `[seed] Akun admin ...`, diikuti `[PADECO] API server berjalan ...` dan `[PADECO] Origin frontend diizinkan: ...`.
7. Buka `https://<domain-railway-anda>/admin` dan login memakai `ADMIN_USERNAME` (atau `ADMIN_EMAIL`) + `ADMIN_PASSWORD` yang diset di Railway — pastikan tanda hubungnya hyphen biasa `-`, bukan en dash `–` (sering berubah saat menyalin dari chat/dokumen).

> Tanpa menjalankan `npm run seed`, database baru hasil deploy hanya berisi skema kosong (tanpa akun admin) sehingga semua percobaan login dibalas 401 `"Username atau password salah."`. Bila `ADMIN_PASSWORD` di Railway diubah, jalankan `npm run seed` lagi (atau redeploy dengan Start Command `npm run seed && npm run start`) agar seed memperbarui hash password di database. Migrasi startup bersifat aditif dan tidak menghapus karya, penilaian lama, maupun baris demo lama; tetap backup volume `/data` lebih dulu sebelum setiap deploy.

> **Dockerfile / `.dockerignore`:** repositori ini tidak memiliki `Dockerfile` maupun `.dockerignore` (Railway memakai deteksi otomatis Railpack/Nixpacks dari root proyek). Bila Anda menambahkan Dockerfile sendiri, pastikan seluruh folder `server/` dan `dist/` ikut disalin — seed dan server tidak membutuhkan folder `src/` (seed hanya membuat skema + akun admin dari `.env`).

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
