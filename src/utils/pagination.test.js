import { describe, expect, it } from 'vitest';
import { getPageNumbers } from './pagination';

describe('getPageNumbers', () => {
  it('mengembalikan daftar kosong bila tidak ada halaman', () => {
    expect(getPageNumbers(1, 0)).toEqual([]);
    expect(getPageNumbers(1, -3)).toEqual([]);
  });

  it('menampilkan semua nomor bila total halaman sedikit', () => {
    expect(getPageNumbers(1, 1)).toEqual([1]);
    expect(getPageNumbers(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('membuat elipsis di kanan saat halaman aktif dekat awal', () => {
    expect(getPageNumbers(2, 12)).toEqual([1, 2, 3, 'ellipsis-end', 12]);
  });

  it('membuat elipsis di kiri saat halaman aktif dekat akhir', () => {
    expect(getPageNumbers(11, 12)).toEqual([1, 'ellipsis-start', 10, 11, 12]);
  });

  it('membuat elipsis di kedua sisi saat halaman aktif di tengah', () => {
    expect(getPageNumbers(6, 12)).toEqual([1, 'ellipsis-start', 5, 6, 7, 'ellipsis-end', 12]);
  });

  it('menampilkan halaman sisipan (bukan elipsis) saat hanya berselisih satu', () => {
    expect(getPageNumbers(3, 12)).toEqual([1, 2, 3, 4, 'ellipsis-end', 12]);
    expect(getPageNumbers(10, 12)).toEqual([1, 'ellipsis-start', 9, 10, 11, 12]);
  });

  it('mengapit halaman aktif yang di luar rentang', () => {
    expect(getPageNumbers(99, 12)).toEqual([1, 'ellipsis-start', 11, 12]);
    expect(getPageNumbers(-2, 12)).toEqual([1, 2, 'ellipsis-end', 12]);
  });
});
