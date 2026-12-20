import { describe, expect, it } from 'vitest';
import {
  formatDateId,
  formatDateTimeId,
  formatTimeId,
  isWithinLastDay,
  normalizeSearchText,
  padTwo,
} from './format';

describe('formatDateId', () => {
  it('memformat tanggal ke bahasa Indonesia dalam zona WIB', () => {
    expect(formatDateId('2026-12-19T19:42:00+07:00')).toBe('19 Des 2026');
    expect(formatDateId('2026-12-23T23:59:00+07:00')).toBe('23 Des 2026');
  });

  it('mengonversi UTC ke WIB dengan benar', () => {
    // 31 Des 2026 18:30 UTC = 1 Jan 2027 01:30 WIB
    expect(formatDateId('2026-12-31T18:30:00Z')).toBe('1 Jan 2027');
  });

  it('mengembalikan string kosong untuk tanggal tidak valid', () => {
    expect(formatDateId('bukan-tanggal')).toBe('');
    expect(formatDateId(undefined)).toBe('');
  });
});

describe('formatTimeId & formatDateTimeId', () => {
  it('memformat jam WIB dengan nol di depan', () => {
    expect(formatTimeId('2026-12-19T19:42:00+07:00')).toBe('19.42 WIB');
    expect(formatTimeId('2026-12-20T03:05:00+07:00')).toBe('03.05 WIB');
  });

  it('mengonversi UTC ke WIB, termasuk pergantian hari', () => {
    expect(formatTimeId('2026-12-19T16:30:00Z')).toBe('23.30 WIB');
    expect(formatDateTimeId('2026-12-19T17:15:00Z')).toBe('20 Des 2026, 00.15 WIB');
  });

  it('mengembalikan string kosong untuk tanggal tidak valid', () => {
    expect(formatTimeId('bukan-tanggal')).toBe('');
    expect(formatDateTimeId(null)).toBe('');
  });
});

describe('normalizeSearchText', () => {
  it('mengubah ke huruf kecil, menghapus spasi tepi, dan menormalkan diakritik', () => {
    expect(normalizeSearchText('  SMAN 1   Cilegon ')).toBe('sman 1   cilegon');
    expect(normalizeSearchText('Café Naïve')).toBe('cafe naive');
  });

  it('menangani null dan undefined dengan aman', () => {
    expect(normalizeSearchText(null)).toBe('');
    expect(normalizeSearchText(undefined)).toBe('');
    expect(normalizeSearchText(123)).toBe('123');
  });
});

describe('isWithinLastDay', () => {
  const NOW = Date.parse('2026-12-20T12:00:00Z');
  const HOUR = 60 * 60 * 1000;

  it('true untuk waktu dalam 24 jam terakhir', () => {
    expect(isWithinLastDay(new Date(NOW - HOUR).toISOString(), NOW)).toBe(true);
    expect(isWithinLastDay(new Date(NOW).toISOString(), NOW)).toBe(true);
  });

  it('false untuk lebih dari 24 jam atau tanggal di masa depan', () => {
    expect(isWithinLastDay(new Date(NOW - 25 * HOUR).toISOString(), NOW)).toBe(false);
    expect(isWithinLastDay(new Date(NOW + HOUR).toISOString(), NOW)).toBe(false);
  });

  it('false untuk tanggal tidak valid', () => {
    expect(isWithinLastDay('bukan-tanggal', NOW)).toBe(false);
  });
});

describe('padTwo', () => {
  it('menambahkan nol di depan angka satu digit', () => {
    expect(padTwo(0)).toBe('00');
    expect(padTwo(6)).toBe('06');
    expect(padTwo(12)).toBe('12');
    expect(padTwo(123)).toBe('123');
  });

  it('tidak menampilkan angka negatif', () => {
    expect(padTwo(-5)).toBe('00');
  });
});
