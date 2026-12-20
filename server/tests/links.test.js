import { describe, expect, it } from 'vitest';
import { parseDeploymentUrl, parseGithubUrl } from '../utils/links.js';

describe('parseGithubUrl', () => {
  it('menerima & menormalkan berbagai bentuk link repositori GitHub', () => {
    const validCases = [
      ['https://github.com/tim-uji/repo-uji', 'https://github.com/tim-uji/repo-uji'],
      ['http://github.com/tim-uji/repo-uji', 'https://github.com/tim-uji/repo-uji'],
      ['https://www.github.com/tim-uji/repo-uji', 'https://github.com/tim-uji/repo-uji'],
      ['  https://github.com/Tim-Uji/Repo.Uji_2026  ', 'https://github.com/Tim-Uji/Repo.Uji_2026'],
      ['https://github.com/tim-uji/repo-uji.git', 'https://github.com/tim-uji/repo-uji'],
      ['https://github.com/tim-uji/repo-uji/', 'https://github.com/tim-uji/repo-uji'],
      [
        'https://github.com/tim-uji/repo-uji/tree/main/src?tab=readme#bagian',
        'https://github.com/tim-uji/repo-uji',
      ],
      ['https://github.com/a/b', 'https://github.com/a/b'],
    ];

    for (const [input, expected] of validCases) {
      const result = parseGithubUrl(input);
      expect(result, input).toEqual({ valid: true, url: expected, error: '' });
    }
  });

  it('menolak link kosong, bukan teks, berspasi, atau tanpa http(s)://', () => {
    expect(parseGithubUrl('')).toMatchObject({ valid: false, url: null });
    expect(parseGithubUrl('   ').error).toMatch(/wajib diisi/i);
    expect(parseGithubUrl(null).error).toMatch(/wajib diisi/i);
    expect(parseGithubUrl(undefined).error).toMatch(/wajib diisi/i);
    expect(parseGithubUrl(123).error).toMatch(/wajib diisi/i);
    expect(parseGithubUrl('https://github.com/tim uji/repo').error).toMatch(/spasi/i);
    expect(parseGithubUrl('github.com/tim-uji/repo-uji').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseGithubUrl('javascript:alert(1)').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseGithubUrl('ftp://github.com/tim-uji/repo-uji').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseGithubUrl('https://').error).toMatch(/tidak valid/i);
  });

  it('hanya menerima domain github.com dan path owner/repo yang valid', () => {
    expect(parseGithubUrl('https://gitlab.com/tim-uji/repo-uji').error).toMatch(/github\.com/);
    expect(parseGithubUrl('https://evilgithub.com/tim-uji/repo-uji').error).toMatch(/github\.com/);
    expect(parseGithubUrl('https://github.com.evil.example/tim-uji/repo-uji').error).toMatch(/github\.com/);
    expect(parseGithubUrl('https://github.com:8443/tim-uji/repo-uji').error).toMatch(/github\.com/);
    expect(parseGithubUrl('https://user:pass@github.com/tim-uji/repo-uji').error).toMatch(/tidak valid/i);

    expect(parseGithubUrl('https://github.com/tim-uji').error).toMatch(/owner\/repo/);
    expect(parseGithubUrl('https://github.com/').error).toMatch(/owner\/repo/);
    expect(parseGithubUrl('https://github.com/tim-uji/.git').error).toMatch(/owner\/repo/);

    expect(parseGithubUrl('https://github.com/-tim/repo').error).toMatch(/tidak valid/i);
    expect(parseGithubUrl('https://github.com/tim-/repo').error).toMatch(/tidak valid/i);
    expect(parseGithubUrl('https://github.com/tim/repo spasi').error).toMatch(/spasi/i);
    expect(parseGithubUrl(`https://github.com/tim/${'a'.repeat(101)}`).error).toMatch(/tidak valid/i);
    expect(parseGithubUrl(`https://github.com/tim/repo?x=${'a'.repeat(500)}`).error).toMatch(/maksimal 500/i);
  });
});

describe('parseDeploymentUrl', () => {
  it('menerima URL http(s) publik & menormalkan garis miring trailing', () => {
    const validCases = [
      ['https://nama-aplikasi.vercel.app', 'https://nama-aplikasi.vercel.app'],
      ['https://nama-aplikasi.vercel.app/', 'https://nama-aplikasi.vercel.app'],
      ['http://demo.example.com', 'http://demo.example.com'],
      ['  https://Demo.Example.com/  ', 'https://demo.example.com'],
      ['https://demo.example.com/app', 'https://demo.example.com/app'],
      ['https://demo.example.com/app/?ref=padeco#mulai', 'https://demo.example.com/app/?ref=padeco#mulai'],
      ['https://demo.example.com:8443/demo', 'https://demo.example.com:8443/demo'],
      ['https://sub.domain.example.co.id/a/b', 'https://sub.domain.example.co.id/a/b'],
    ];

    for (const [input, expected] of validCases) {
      const result = parseDeploymentUrl(input);
      expect(result, input).toEqual({ valid: true, url: expected, error: '' });
    }
  });

  it('menolak link kosong, berspasi, skema selain http(s), atau karakter kontrol', () => {
    expect(parseDeploymentUrl('').error).toMatch(/wajib diisi/i);
    expect(parseDeploymentUrl(null).error).toMatch(/wajib diisi/i);
    expect(parseDeploymentUrl({ url: 'https://a.example.com' }).error).toMatch(/wajib diisi/i);
    expect(parseDeploymentUrl('https://demo.example.com/a b').error).toMatch(/spasi/i);
    expect(parseDeploymentUrl('https://demo.example.com/a\nb').error).toMatch(/spasi/i);
    expect(parseDeploymentUrl('demo.example.com').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseDeploymentUrl('javascript:alert(1)').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseDeploymentUrl('ftp://demo.example.com').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseDeploymentUrl('https://').error).toMatch(/tidak valid/i);
  });

  it('menolak localhost, host tanpa titik, kredensial, dan URL terlalu panjang', () => {
    expect(parseDeploymentUrl('http://localhost:3000').error).toMatch(/localhost/i);
    expect(parseDeploymentUrl('http://LOCALHOST/').error).toMatch(/localhost/i);
    expect(parseDeploymentUrl('https://app.localhost').error).toMatch(/localhost/i);
    expect(parseDeploymentUrl('https://intranet').error).toMatch(/domain yang valid/i);
    expect(parseDeploymentUrl('https://user:pass@demo.example.com').error).toMatch(/username atau password/i);
    expect(parseDeploymentUrl(`https://demo.example.com/${'a'.repeat(480)}`).error).toMatch(/maksimal 500/i);
    expect(parseDeploymentUrl(`https://demo.example.com/?q=${'a'.repeat(500)}`).error).toMatch(/maksimal 500/i);
  });
});
