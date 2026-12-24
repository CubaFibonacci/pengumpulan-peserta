-- ============================================================================
--  PADECO 2026 — Skema database backend (SQLite)
--  Dijalankan otomatis oleh server (`migrate`) dan oleh script seed.
--  Semua akses data memakai prepared statement terparameterisasi.
-- ============================================================================

-- 1. Akun admin/pengguna internal. Password selalu disimpan sebagai hash bcrypt.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'juri')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (username <> ''),
  CHECK (email <> ''),
  CHECK (password_hash LIKE '$2%')
);

-- 2. Karya peserta. `members` disimpan sebagai array JSON.
--    `github_url` & `deployment_url` boleh NULL untuk karya lama dari sebelum kolom ini ada.
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  members TEXT NOT NULL CHECK (json_valid(members) AND json_array_length(members) BETWEEN 1 AND 12),
  institution TEXT NOT NULL CHECK (length(institution) BETWEEN 2 AND 100),
  youtube_id TEXT NOT NULL CHECK (length(youtube_id) = 11),
  youtube_url TEXT NOT NULL CHECK (youtube_url = 'https://www.youtube.com/watch?v=' || youtube_id),
  github_url TEXT,
  deployment_url TEXT,
  -- Status diskualifikasi (DIS) bersifat flag/aditif, BUKAN hapus data.
  -- `disqualified` = 0 (aktif) / 1 (didiskualifikasi). Bila 1, `disqualified_reason`,
  -- `disqualified_at`, dan `disqualified_by` menyimpan jejak audit keputusan juri/admin.
  -- Kolom ini ditambahkan secara aditif oleh migrate() sehingga database lama tetap kompatibel.
  disqualified INTEGER NOT NULL DEFAULT 0 CHECK (disqualified IN (0, 1)),
  disqualified_reason TEXT,
  disqualified_at TEXT,
  disqualified_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions (created_at DESC);

-- 3. Penilaian juri (lima kriteria 0–100 + catatan). Satu karya punya maksimal satu penilaian.
CREATE TABLE IF NOT EXISTS scores (
  submission_id TEXT PRIMARY KEY REFERENCES submissions (id) ON DELETE CASCADE,
  live_demo INTEGER NOT NULL CHECK (live_demo BETWEEN 0 AND 100),
  technical INTEGER NOT NULL CHECK (technical BETWEEN 0 AND 100),
  functionality INTEGER NOT NULL CHECK (functionality BETWEEN 0 AND 100),
  presentation INTEGER NOT NULL CHECK (presentation BETWEEN 0 AND 100),
  uiux INTEGER NOT NULL CHECK (uiux BETWEEN 0 AND 100),
  note TEXT NOT NULL DEFAULT '',
  scored_by INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_updated_at ON scores (updated_at DESC);

-- 4. Penilaian 2 sesi (Sesi 1 Kurasi 3 kriteria bobot 60%, Sesi 2 Final 5 kriteria bobot 100%).
--    Tabel `scores` di atas dipertahankan utuh sebagai arsip data lama dan
--    di-backfill ke sesi 2 secara non-destruktif oleh `migrate()`.
CREATE TABLE IF NOT EXISTS session_scores (
  submission_id TEXT NOT NULL REFERENCES submissions (id) ON DELETE CASCADE,
  session INTEGER NOT NULL CHECK (session IN (1, 2)),
  live_demo INTEGER NOT NULL CHECK (live_demo BETWEEN 0 AND 100),
  technical INTEGER CHECK (technical IS NULL OR technical BETWEEN 0 AND 100),
  functionality INTEGER NOT NULL CHECK (functionality BETWEEN 0 AND 100),
  presentation INTEGER CHECK (presentation IS NULL OR presentation BETWEEN 0 AND 100),
  uiux INTEGER NOT NULL CHECK (uiux BETWEEN 0 AND 100),
  note TEXT NOT NULL DEFAULT '',
  scored_by INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (submission_id, session),
  CHECK (
    (session = 1 AND technical IS NULL AND presentation IS NULL)
    OR (session = 2 AND technical IS NOT NULL AND presentation IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_session_scores_updated_at ON session_scores (updated_at DESC);

-- 5. Pengaturan aplikasi (key-value). Tersimpan permanen di database SQLite
--    (mis. Railway Volume) sehingga status galeri & leaderboard publik bertahan
--    setelah restart.
--    `public_gallery_enabled` default 'false': karya peserta disembunyikan dari
--    publik sampai admin mempublikasikannya setelah tahap penilaian selesai.
--    `leaderboard_published` default 'false': peringkat & rekap hasil peserta
--    tidak dikirim ke endpoint publik sebelum admin mempublikasikannya.
--    Kedua baris ditambahkan secara aditif dengan `INSERT OR IGNORE` sehingga
--    database lama tetap kompatibel tanpa menghapus data yang sudah ada.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES ('public_gallery_enabled', 'false');
INSERT OR IGNORE INTO settings (key, value) VALUES ('leaderboard_published', 'false');
