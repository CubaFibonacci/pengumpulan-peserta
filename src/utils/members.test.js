import { describe, expect, it } from 'vitest';
import { getInitials, parseMemberNames } from './members';

describe('parseMemberNames', () => {
  it('memisahkan nama berdasarkan baris baru, koma, dan titik koma', () => {
    const result = parseMemberNames('Tim Nusantara\nRaka Pratama, Salsabila Putri; Bagas Saputra');

    expect(result).toEqual(['Tim Nusantara', 'Raka Pratama', 'Salsabila Putri', 'Bagas Saputra']);
  });

  it('merapikan spasi berlebih dan entri kosong', () => {
    expect(parseMemberNames('  Raka   Pratama ,, \n\n  Salsabila \n')).toEqual([
      'Raka Pratama',
      'Salsabila',
    ]);
  });

  it('menghapus penomoran dan bullet yang ikut ter-paste', () => {
    const input = '1. Raka Pratama\n- Salsabila Putri\n• Bagas Saputra\n(2) Nadia Rahmawati\n3) Yoga Pratama';

    expect(parseMemberNames(input)).toEqual([
      'Raka Pratama',
      'Salsabila Putri',
      'Bagas Saputra',
      'Nadia Rahmawati',
      'Yoga Pratama',
    ]);
  });

  it('menghapus duplikat tanpa membedakan huruf besar/kecil', () => {
    expect(parseMemberNames('Raka Pratama, raka pratama, RAKA PRATAMA, Salsabila')).toEqual([
      'Raka Pratama',
      'Salsabila',
    ]);
  });

  it('mempertahankan urutan kemunculan pertama', () => {
    expect(parseMemberNames('Budi, Ani, Citra')).toEqual(['Budi', 'Ani', 'Citra']);
  });

  it('mengembalikan array kosong untuk input kosong atau bukan string', () => {
    expect(parseMemberNames('')).toEqual([]);
    expect(parseMemberNames('   ,  ; \n ')).toEqual([]);
    expect(parseMemberNames(null)).toEqual([]);
    expect(parseMemberNames(undefined)).toEqual([]);
    expect(parseMemberNames(123)).toEqual([]);
  });

  it('membatasi jumlah nama sesuai limit', () => {
    const many = Array.from({ length: 20 }, (_, index) => `Anggota ${index + 1}`).join(', ');

    expect(parseMemberNames(many)).toHaveLength(12);
    expect(parseMemberNames(many, 3)).toEqual(['Anggota 1', 'Anggota 2', 'Anggota 3']);
  });

  it('tidak memotong nama tunggal yang panjang (validasi panjang dilakukan pemanggil)', () => {
    const longName = 'A'.repeat(120);

    expect(parseMemberNames(longName)).toEqual([longName]);
  });

  it('menerima nama dengan diakritik dan tanda hubung', () => {
    expect(parseMemberNames('Andi Saputra, Nur Aisyah, Jean-Luc')).toEqual([
      'Andi Saputra',
      'Nur Aisyah',
      'Jean-Luc',
    ]);
  });
});

describe('getInitials', () => {
  it.each([
    ['Tim Nusantara Creative', 'NC'],
    ['Tim Kreasi 24', 'K'],
    ['Raka Pratama', 'RP'],
    ['Aisyah', 'A'],
    ['Aisyah Nur Fadhilah', 'AN'],
    ['  salsabila   putri  ', 'SP'],
    ['Kelompok Belajar', 'B'],
    ['Team Rocket', 'R'],
  ])('menghasilkan inisial untuk "%s" -> "%s"', (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });

  it('mengembalikan tanda tanya untuk input kosong atau tidak valid', () => {
    expect(getInitials('')).toBe('?');
    expect(getInitials('   ')).toBe('?');
    expect(getInitials(null)).toBe('?');
    expect(getInitials(undefined)).toBe('?');
  });

  it('membersihkan tanda baca dan tetap mengembalikan huruf', () => {
    expect(getInitials('...')).toBe('.');
    expect(getInitials('(Raka) Pratama')).toBe('RP');
  });
});
