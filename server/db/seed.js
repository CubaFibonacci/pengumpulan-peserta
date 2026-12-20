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
 * Seed idempoten: hanya membuat / memperbarui akun admin dari kredensial `.env`
 * (password di-hash bcrypt). Tidak pernah membuat data karya, penilaian, atau data contoh.
 *
 * @param {import('better-sqlite3').Database} db
 * @param {ReturnType<import('../config.js').loadConfig>} config
 * @returns {Promise<{ admin: { id: number, username: string, email: string, role: 'admin', created: boolean } }>}
 */
export async function seedDatabase(db, config) {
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

  return { admin };
}
