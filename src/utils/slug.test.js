import { describe, expect, it } from 'vitest';
import {
  buildParticipantHash,
  buildParticipantSlugMap,
  findSubmissionByParticipantHash,
  isParticipantHash,
  parseParticipantHash,
  slugifyParticipantName,
} from './slug';

const LIST = [
  { id: 'demo-1', members: ['Tim Nusantara Creative', 'Raka Pratama'] },
  { id: 'demo-2', members: ['Aisyah Nur Fadhilah'] },
  { id: 'demo-3', members: ['Tim Nusantara Creative'] },
  { id: 'sub-abc', members: ['Déwi Lestari & Rekan'] },
];

describe('slugifyParticipantName', () => {
  it('mengubah nama menjadi slug huruf kecil', () => {
    expect(slugifyParticipantName('Tim Nusantara Creative')).toBe('tim-nusantara-creative');
    expect(slugifyParticipantName('Déwi Lestari & Rekan')).toBe('dewi-lestari-rekan');
    expect(slugifyParticipantName('  SMAN 1 Cilegon  ')).toBe('sman-1-cilegon');
  });

  it('merapikan simbol berulang dan spasi', () => {
    expect(slugifyParticipantName('Tim --- Kreasi 24!!!')).toBe('tim-kreasi-24');
  });

  it('mengembalikan slug cadangan untuk nama kosong', () => {
    expect(slugifyParticipantName('')).toBe('peserta');
    expect(slugifyParticipantName(null)).toBe('peserta');
    expect(slugifyParticipantName('###')).toBe('peserta');
  });

  it('membatasi panjang slug', () => {
    expect(slugifyParticipantName('A'.repeat(100))).toHaveLength(60);
  });
});

describe('buildParticipantSlugMap & buildParticipantHash', () => {
  it('membuat slug unik untuk nama utama yang sama', () => {
    const map = buildParticipantSlugMap(LIST);
    expect(map.get('demo-1')).toBe('tim-nusantara-creative');
    expect(map.get('demo-3')).toBe('tim-nusantara-creative-2');
    expect(map.get('sub-abc')).toBe('dewi-lestari-rekan');
  });

  it('menyusun hash peserta dari nama utama', () => {
    expect(buildParticipantHash(LIST[0], LIST)).toBe('#peserta-tim-nusantara-creative');
    expect(buildParticipantHash(LIST[2], LIST)).toBe('#peserta-tim-nusantara-creative-2');
    expect(buildParticipantHash(LIST[3])).toBe('#peserta-dewi-lestari-rekan');
    expect(buildParticipantHash(null)).toBe('');
  });
});

describe('parseParticipantHash & isParticipantHash', () => {
  it('mengurai hash peserta tanpa peduli huruf besar/kecil', () => {
    expect(parseParticipantHash('#peserta-Tim-Nusantara')).toBe('tim-nusantara');
    expect(parseParticipantHash('  #PESERTA-Demo-1  ')).toBe('demo-1');
  });

  it('mengembalikan string kosong untuk hash lain', () => {
    expect(parseParticipantHash('#galeri')).toBe('');
    expect(parseParticipantHash('#/admin')).toBe('');
    expect(parseParticipantHash('#peserta-')).toBe('');
    expect(parseParticipantHash('')).toBe('');
    expect(parseParticipantHash(null)).toBe('');
  });

  it('mendeteksi hash peserta', () => {
    expect(isParticipantHash('#peserta-aisyah-nur-fadhilah')).toBe(true);
    expect(isParticipantHash('#kumpulkan')).toBe(false);
  });
});

describe('findSubmissionByParticipantHash', () => {
  it('menemukan karya berdasarkan slug nama', () => {
    expect(findSubmissionByParticipantHash(LIST, '#peserta-tim-nusantara-creative')?.id).toBe('demo-1');
    expect(findSubmissionByParticipantHash(LIST, '#peserta-tim-nusantara-creative-2')?.id).toBe('demo-3');
    expect(findSubmissionByParticipantHash(LIST, '#peserta-aisyah-nur-fadhilah')?.id).toBe('demo-2');
  });

  it('mendukung pencocokan langsung dengan ID karya', () => {
    expect(findSubmissionByParticipantHash(LIST, '#peserta-sub-abc')?.id).toBe('sub-abc');
  });

  it('mengembalikan null bila tidak ada yang cocok', () => {
    expect(findSubmissionByParticipantHash(LIST, '#peserta-tidak-ada')).toBeNull();
    expect(findSubmissionByParticipantHash(LIST, '#galeri')).toBeNull();
    expect(findSubmissionByParticipantHash([], '#peserta-demo-1')).toBeNull();
  });
});
