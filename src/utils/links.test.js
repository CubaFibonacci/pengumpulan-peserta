import { describe, expect, it } from 'vitest';
import { parseDeploymentUrl, parseGithubUrl } from './links';

describe('parseGithubUrl (frontend)', () => {
  it('menormalkan link GitHub yang valid ke bentuk kanonik', () => {
    expect(parseGithubUrl('https://www.github.com/Tim-Uji/Repo-Uji.git')).toEqual({
      valid: true,
      url: 'https://github.com/Tim-Uji/Repo-Uji',
      error: '',
    });
    expect(parseGithubUrl('  https://github.com/tim/repo/tree/main?tab=readme  ').url).toBe(
      'https://github.com/tim/repo',
    );
    expect(parseGithubUrl('http://github.com/tim/repo').url).toBe('https://github.com/tim/repo');
  });

  it('menolak link kosong, berspasi, tanpa skema http(s), atau bukan github.com', () => {
    expect(parseGithubUrl('').error).toMatch(/wajib diisi/i);
    expect(parseGithubUrl('   ').error).toMatch(/wajib diisi/i);
    expect(parseGithubUrl('https://github.com/tim uji/repo').error).toMatch(/spasi/i);
    expect(parseGithubUrl('github.com/tim/repo').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseGithubUrl('javascript:alert(1)').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseGithubUrl('https://gitlab.com/tim/repo').error).toMatch(/github\.com/);
    expect(parseGithubUrl('https://github.com/tim').error).toMatch(/owner\/repo/);
    expect(parseGithubUrl('https://github.com/-tim/repo').error).toMatch(/tidak valid/i);
  });
});

describe('parseDeploymentUrl (frontend)', () => {
  it('menormalkan URL deployment publik yang valid', () => {
    expect(parseDeploymentUrl('https://nama-aplikasi.vercel.app/')).toEqual({
      valid: true,
      url: 'https://nama-aplikasi.vercel.app',
      error: '',
    });
    expect(parseDeploymentUrl('https://Demo.Example.com/App/?ref=1#mulai')).toEqual({
      valid: true,
      url: 'https://demo.example.com/App/?ref=1#mulai',
      error: '',
    });
    expect(parseDeploymentUrl('http://demo.example.com:8080').url).toBe('http://demo.example.com:8080');
  });

  it('menolak URL kosong, localhost, host tanpa titik, dan skema berbahaya', () => {
    expect(parseDeploymentUrl('').error).toMatch(/wajib diisi/i);
    expect(parseDeploymentUrl('https://demo.example.com/a b').error).toMatch(/spasi/i);
    expect(parseDeploymentUrl('demo.example.com').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseDeploymentUrl('javascript:alert(1)').error).toMatch(/http:\/\/ atau https:\/\//i);
    expect(parseDeploymentUrl('http://localhost:3000').error).toMatch(/localhost/i);
    expect(parseDeploymentUrl('https://app.localhost').error).toMatch(/localhost/i);
    expect(parseDeploymentUrl('https://intranet').error).toMatch(/domain yang valid/i);
    expect(parseDeploymentUrl(`https://demo.example.com/${'a'.repeat(500)}`).error).toMatch(/maksimal 500/i);
  });
});
