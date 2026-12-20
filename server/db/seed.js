import bcrypt from 'bcrypt';

const SEED_USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,49}$/;
const SEED_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Memvalidasi kredensial admin awal yang berasal dari `.env`
 * (ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD).
 */
export function validateSeedCredentials({ username, email, password } = {}) {
  const errors = [];
  const cleanUsername = String(username ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = typeof password === 'string' ? password : '';

  if (!cleanUsername) {
    errors.push('ADMIN_USERNAME wajib diisi di .env.');
  } else if (!SEED_USERNAME_PATTERN.test(cleanUsername)) {
    errors.push('ADMIN_USERNAME hanya boleh huruf, angka, titik, garis bawah, atau tanda hubung (3–50 karakter).');
  }

  if (!cleanEmail) {
    errors.push('ADMIN_EMAIL wajib diisi di .env.');
  } else if (cleanEmail.length > 254 || !SEED_EMAIL_PATTERN.test(cleanEmail)) {
    errors.push('ADMIN_EMAIL tidak valid.');
  }

  if (!rawPassword) {
    errors.push('ADMIN_PASSWORD wajib diisi di .env.');
  } else if (rawPassword.length < 8) {
    errors.push('ADMIN_PASSWORD minimal 8 karakter.');
  } else if (Buffer.byteLength(rawPassword, 'utf8') > 72) {
    errors.push('ADMIN_PASSWORD maksimal 72 byte (batas aman bcrypt).');
  }

  return {
    valid: errors.length === 0,
    errors,
    credentials: { username: cleanUsername, email: cleanEmail, password: rawPassword },
  };
}

/**
 * Seed idempoten:
 * 1. Membuat / memperbarui akun admin dari kredensial `.env` (password di-hash bcrypt).
 * 2. Bila `SEED_DEMO_DATA` aktif (`true`), memasukkan karya contoh + skor bawaannya.
 *    Skor contoh yang sudah diubah admin tidak ditimpa saat seed dijalankan ulang.
 *
 * Data contoh (`./demoSubmissions.js`, `./demoScores.js`) berada di folder `server/db/`
 * dan TIDAK diimpor secara statis: keduanya hanya dimuat lewat dynamic import di dalam
 * cabang `config.demoDataEnabled`. Jadi saat `SEED_DEMO_DATA=false` file demo tidak
 * pernah disentuh, dan seed tetap jalan di container produksi yang hanya berisi
 * folder `server/` + `dist/` (tanpa `src/`).
 *
 * @param {import('better-sqlite3').Database} db
 * @param {ReturnType<import('../config.js').loadConfig>} config
 * @param {{ demoSubmissions?: object[], demoScores?: object[] }} [overrides]
 */
export async function seedDatabase(db, config, overrides = {}) {
  const { valid, errors, credentials } = validateSeedCredentials(config.adminSeed);
  if (!valid) {
    throw new Error(`Kredensial admin seed belum valid:\n- ${errors.join('\n- ')}`);
  }

  const passwordHash = await bcrypt.hash(credentials.password, config.bcryptSaltRounds);
  const now = new Date().toISOString();

  const seedAdmin = db.transaction(() => {
    const byUsername = db
      .prepare('SELECT id, username, email FROM users WHERE username = ?')
      .get(credentials.username);
    const byEmail = db
      .prepare('SELECT id, username, email FROM users WHERE email = ?')
      .get(credentials.email);

    if (byUsername && byEmail && byUsername.id !== byEmail.id) {
      throw new Error(
        'ADMIN_USERNAME dan ADMIN_EMAIL sudah dipakai oleh dua akun berbeda. Gunakan kombinasi lain di .env.',
      );
    }

    const existing = byUsername ?? byEmail ?? null;
    if (existing) {
      db.prepare(
        `UPDATE users
            SET username = ?, email = ?, password_hash = ?, role = 'admin'
          WHERE id = ?`,
      ).run(credentials.username, credentials.email, passwordHash, existing.id);
      return {
        id: existing.id,
        username: credentials.username,
        email: credentials.email,
        role: 'admin',
        created: false,
      };
    }

    const info = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, role, created_at)
         VALUES (?, ?, ?, 'admin', ?)`,
      )
      .run(credentials.username, credentials.email, passwordHash, now);
    return {
      id: Number(info.lastInsertRowid),
      username: credentials.username,
      email: credentials.email,
      role: 'admin',
      created: true,
    };
  });

  const admin = seedAdmin();

  let demoSubmissionCount = 0;
  let demoScoreCount = 0;

  if (config.demoDataEnabled) {
    // Dynamic import: hanya dimuat saat data contoh memang diminta.
    const demoSubmissions =
      overrides.demoSubmissions ?? (await import('./demoSubmissions.js')).DEMO_SUBMISSIONS;
    const demoScores =
      overrides.demoScores ?? (await import('./demoScores.js')).DEMO_SCORES;

    const seedDemo = db.transaction(() => {
      const upsertSubmission = db.prepare(
        `INSERT INTO submissions
           (id, members, institution, youtube_id, youtube_url, is_demo, is_hidden, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, 0, ?, NULL)
         ON CONFLICT (id) DO UPDATE SET
           members = excluded.members,
           institution = excluded.institution,
           youtube_id = excluded.youtube_id,
           youtube_url = excluded.youtube_url,
           is_demo = 1`,
      );

      for (const demo of demoSubmissions) {
        upsertSubmission.run(
          demo.id,
          JSON.stringify(demo.members),
          demo.institution,
          demo.youtubeId,
          demo.youtubeUrl,
          new Date(demo.createdAt).toISOString(),
        );
        demoSubmissionCount += 1;
      }

      const upsertDefault = db.prepare(
        `INSERT INTO score_defaults
           (submission_id, live_demo, technical, functionality, presentation, uiux, note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (submission_id) DO UPDATE SET
           live_demo = excluded.live_demo,
           technical = excluded.technical,
           functionality = excluded.functionality,
           presentation = excluded.presentation,
           uiux = excluded.uiux,
           note = excluded.note,
           updated_at = excluded.updated_at`,
      );

      // Hanya mengisi skor awal untuk karya contoh yang belum punya penilaian;
      // override dari admin tidak tertimpa saat seed dijalankan ulang.
      const insertScoreIfMissing = db.prepare(
        `INSERT INTO scores
           (submission_id, live_demo, technical, functionality, presentation, uiux, note, is_default, scored_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, NULL, ?)
         ON CONFLICT (submission_id) DO NOTHING`,
      );

      for (const score of demoScores) {
        const s = score.scores;
        const updatedAt = new Date(score.updatedAt).toISOString();
        upsertDefault.run(score.submissionId, s.liveDemo, s.technical, s.functionality, s.presentation, s.uiux, score.note ?? '', updatedAt);
        insertScoreIfMissing.run(score.submissionId, s.liveDemo, s.technical, s.functionality, s.presentation, s.uiux, score.note ?? '', updatedAt);
        demoScoreCount += 1;
      }
    });

    seedDemo();
  }

  return { admin, demoSubmissions: demoSubmissionCount, demoScores: demoScoreCount };
}
