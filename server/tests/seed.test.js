import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createTestConfig } from './helpers.js';
import { migrate, openDatabase } from '../db/index.js';
import { seedDatabase } from '../db/seed.js';

const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Daftar file .js produksi di folder server/ (tanpa folder tests). */
function listServerSourceFiles(dir = SERVER_ROOT) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'tests' || entry.name === 'node_modules') continue;
      files.push(...listServerSourceFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

async function seedWith(envOverrides) {
  const config = createTestConfig(envOverrides);
  const db = openDatabase(':memory:');
  migrate(db);
  const result = await seedDatabase(db, config);
  return { db, result };
}

describe('seed mandiri tanpa folder src/', () => {
  it('SEED_DEMO_DATA=false tetap membuat tabel + akun admin tanpa data contoh', async () => {
    const { db, result } = await seedWith({ SEED_DEMO_DATA: 'false' });

    expect(result.admin.created).toBe(true);
    expect(result.demoSubmissions).toBe(0);
    expect(result.demoScores).toBe(0);

    expect(db.prepare('SELECT COUNT(*) AS total FROM users').get().total).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores').get().total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM score_defaults').get().total).toBe(0);
    db.close();
  });

  it('SEED_DEMO_DATA=true memuat data contoh dari server/db (6 karya, 4 skor bawaan)', async () => {
    const { db, result } = await seedWith({ SEED_DEMO_DATA: 'true' });

    expect(result.demoSubmissions).toBe(6);
    expect(result.demoScores).toBe(4);
    expect(db.prepare('SELECT COUNT(*) AS total FROM submissions WHERE is_demo = 1').get().total).toBe(6);
    expect(db.prepare('SELECT COUNT(*) AS total FROM scores WHERE is_default = 1').get().total).toBe(4);
    expect(db.prepare('SELECT COUNT(*) AS total FROM score_defaults').get().total).toBe(4);
    db.close();
  });

  it('tidak ada modul server yang mengimpor file dari luar folder server/ (mis. src/)', () => {
    const serverRootWithSep = `${SERVER_ROOT}${path.sep}`;
    const offenders = [];

    for (const file of listServerSourceFiles()) {
      const source = fs.readFileSync(file, 'utf8');
      for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g)) {
        const specifier = match[1];
        const resolved = path.resolve(path.dirname(file), specifier);
        if (!resolved.startsWith(serverRootWithSep)) {
          offenders.push(`${path.relative(SERVER_ROOT, file)} -> ${specifier}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
