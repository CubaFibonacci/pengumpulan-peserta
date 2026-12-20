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

-- 2. Karya peserta + karya contoh (demo). `members` disimpan sebagai array JSON.
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  members TEXT NOT NULL CHECK (json_valid(members) AND json_array_length(members) BETWEEN 1 AND 12),
  institution TEXT NOT NULL CHECK (length(institution) BETWEEN 2 AND 100),
  youtube_id TEXT NOT NULL CHECK (length(youtube_id) = 11),
  youtube_url TEXT NOT NULL CHECK (youtube_url = 'https://www.youtube.com/watch?v=' || youtube_id),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_visibility ON submissions (is_hidden, is_demo);

-- 3. Penilaian juri (lima kriteria 0–100 + catatan). Satu karya punya maksimal satu penilaian.
--    `is_default = 1` menandai skor bawaan hasil seed untuk karya contoh (bukan override admin).
CREATE TABLE IF NOT EXISTS scores (
  submission_id TEXT PRIMARY KEY REFERENCES submissions (id) ON DELETE CASCADE,
  live_demo INTEGER NOT NULL CHECK (live_demo BETWEEN 0 AND 100),
  technical INTEGER NOT NULL CHECK (technical BETWEEN 0 AND 100),
  functionality INTEGER NOT NULL CHECK (functionality BETWEEN 0 AND 100),
  presentation INTEGER NOT NULL CHECK (presentation BETWEEN 0 AND 100),
  uiux INTEGER NOT NULL CHECK (uiux BETWEEN 0 AND 100),
  note TEXT NOT NULL DEFAULT '',
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  scored_by INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_updated_at ON scores (updated_at DESC);

-- 4. Nilai bawaan karya contoh, dipakai untuk memulihkan skor saat reset data.
CREATE TABLE IF NOT EXISTS score_defaults (
  submission_id TEXT PRIMARY KEY REFERENCES submissions (id) ON DELETE CASCADE,
  live_demo INTEGER NOT NULL CHECK (live_demo BETWEEN 0 AND 100),
  technical INTEGER NOT NULL CHECK (technical BETWEEN 0 AND 100),
  functionality INTEGER NOT NULL CHECK (functionality BETWEEN 0 AND 100),
  presentation INTEGER NOT NULL CHECK (presentation BETWEEN 0 AND 100),
  uiux INTEGER NOT NULL CHECK (uiux BETWEEN 0 AND 100),
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
