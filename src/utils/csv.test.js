import { describe, expect, it } from 'vitest';
import {
  escapeCsvValue,
  getSubmissionStatusLabel,
  getWibDateStamp,
  submissionsToCsv,
  SUBMISSION_CSV_HEADERS,
  toCsv,
} from './csv';

describe('escapeCsvValue', () => {
  it('mengembalikan teks biasa tanpa perubahan', () => {
    expect(escapeCsvValue('Tim Nusantara')).toBe('Tim Nusantara');
    expect(escapeCsvValue(42)).toBe('42');
  });

  it('mengubah null/undefined menjadi string kosong', () => {
    expect(escapeCsvValue(null)).toBe('');
    expect(escapeCsvValue(undefined)).toBe('');
  });

  it('membungkus nilai yang mengandung koma, kutip, atau baris baru', () => {
    expect(escapeCsvValue('Cilegon, Banten')).toBe('"Cilegon, Banten"');
    expect(escapeCsvValue('Karya "Terbaik"')).toBe('"Karya ""Terbaik"""');
    expect(escapeCsvValue('baris 1\nbaris 2')).toBe('"baris 1\nbaris 2"');
  });
});

describe('toCsv', () => {
  it('menggabungkan baris dengan CRLF', () => {
    const csv = toCsv(
      ['Nama', 'Kota'],
      [
        ['Raka', 'Cilegon'],
        ['Salsa', 'Serang, Banten'],
      ],
    );
    expect(csv).toBe('Nama,Kota\r\nRaka,Cilegon\r\nSalsa,"Serang, Banten"');
  });
});

/** Parser CSV mini untuk membaca kembali hasil ekspor di test. */
function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (inQuotes) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  cells.push(current);
  return cells;
}

describe('submissionsToCsv', () => {
  const sample = [
    {
      id: 'sub-1',
      members: ['Tim Nusantara', 'Raka Pratama', 'Salsa "Putri"'],
      institution: 'SMAN 1 Cilegon',
      youtubeId: 'WhWc3b3KhnY',
      youtubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
      githubUrl: 'https://github.com/tim-nusantara/padeco',
      deploymentUrl: 'https://nusantara.vercel.app',
      createdAt: '2026-12-19T19:42:00+07:00',
    },
    {
      id: 'sub-2',
      members: ['Aisyah'],
      institution: 'MAN 2 Serang',
      youtubeId: 'UXqq0ZvbOnk',
      youtubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
      githubUrl: null,
      deploymentUrl: null,
      createdAt: '2026-12-18T10:15:00+07:00',
    },
    {
      id: 'sub-3',
      members: ['Tim Diskualifikasi'],
      institution: 'SMK Negeri 1 Cilegon',
      youtubeId: 'R6MlUcmOul8',
      youtubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
      githubUrl: 'https://github.com/tim-dis/repo',
      deploymentUrl: 'https://tim-dis.vercel.app',
      isDisqualified: true,
      disqualifiedReason: 'Pelanggaran periode pengerjaan 17-23 Desember 2026.',
      createdAt: '2026-12-17T10:15:00+07:00',
    },
  ];

  it('menyertakan BOM UTF-8 dan header kolom', () => {
    const csv = submissionsToCsv(sample);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.slice(1).split('\r\n')[0]).toBe(SUBMISSION_CSV_HEADERS.join(','));
  });

  it('mengisi kolom dengan benar termasuk tautan repository dan deployment', () => {
    const lines = submissionsToCsv(sample).slice(1).split('\r\n');
    const participant = parseCsvLine(lines[1]);
    expect(participant).toHaveLength(SUBMISSION_CSV_HEADERS.length);
    expect(participant[0]).toBe('1');
    expect(participant[1]).toBe('sub-1');
    expect(participant[2]).toBe('Tim Nusantara; Raka Pratama; Salsa "Putri"');
    expect(participant[3]).toBe('Tim Nusantara');
    expect(participant[4]).toBe('3');
    expect(participant[5]).toBe('SMAN 1 Cilegon');
    expect(participant[6]).toBe('WhWc3b3KhnY');
    expect(participant[7]).toBe('https://www.youtube.com/watch?v=WhWc3b3KhnY');
    expect(participant[8]).toBe('https://github.com/tim-nusantara/padeco');
    expect(participant[9]).toBe('https://nusantara.vercel.app');
    expect(participant[10]).toBe('2026-12-19T19:42:00+07:00');
    expect(participant[11]).toBe('19 Des 2026, 19.42 WIB');
    expect(participant[12]).toBe('Aktif');
    expect(participant[13]).toBe('');

    const legacy = parseCsvLine(lines[2]);
    expect(legacy).toHaveLength(SUBMISSION_CSV_HEADERS.length);
    expect(legacy[8]).toBe('');
    expect(legacy[9]).toBe('');
    expect(legacy[12]).toBe('Aktif');

    // Peserta berstatus DIS diekspor dengan label & alasan diskualifikasi.
    const disqualified = parseCsvLine(lines[3]);
    expect(disqualified).toHaveLength(SUBMISSION_CSV_HEADERS.length);
    expect(disqualified[12]).toBe('DIDISKUALIFIKASI (DIS)');
    expect(disqualified[13]).toBe('Pelanggaran periode pengerjaan 17-23 Desember 2026.');
  });

  it('aman untuk daftar kosong', () => {
    const csv = submissionsToCsv([]);
    expect(csv.slice(1).split('\r\n')).toHaveLength(1);
    expect(submissionsToCsv(null).slice(1).split('\r\n')).toHaveLength(1);
  });

  it('memakai 14 kolom: tautan, tanggal unggah, lalu status & alasan diskualifikasi', () => {
    expect(SUBMISSION_CSV_HEADERS).toHaveLength(14);
    expect(SUBMISSION_CSV_HEADERS[8]).toBe('Link Repository GitHub');
    expect(SUBMISSION_CSV_HEADERS[9]).toBe('Link Deployment / Demo Live');
    expect(SUBMISSION_CSV_HEADERS[10]).toBe('Tanggal Unggah (ISO)');
    expect(SUBMISSION_CSV_HEADERS[11]).toBe('Tanggal Unggah (WIB)');
    expect(SUBMISSION_CSV_HEADERS[12]).toBe('Status');
    expect(SUBMISSION_CSV_HEADERS[13]).toBe('Alasan Diskualifikasi');
  });

  it('getSubmissionStatusLabel membedakan peserta aktif dan DIS', () => {
    expect(getSubmissionStatusLabel({})).toBe('Aktif');
    expect(getSubmissionStatusLabel({ isDisqualified: false })).toBe('Aktif');
    expect(getSubmissionStatusLabel({ isDisqualified: true })).toBe('DIDISKUALIFIKASI (DIS)');
  });
});

describe('getWibDateStamp', () => {
  it('memakai tanggal WIB, bukan UTC', () => {
    // 31 Des 2026 18:00 UTC = 1 Jan 2027 01:00 WIB
    expect(getWibDateStamp(new Date('2026-12-31T18:00:00Z'))).toBe('2027-01-01');
    expect(getWibDateStamp(new Date('2026-12-20T03:00:00+07:00'))).toBe('2026-12-20');
    expect(getWibDateStamp(new Date('2026-12-20T16:59:00Z'))).toBe('2026-12-20');
  });
});
