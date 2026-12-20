import { describe, expect, it } from 'vitest';
import { getYouTubeThumbnailUrls, parseYouTubeUrl } from './youtube';

const VIDEO_ID = 'dQw4w9WgXcQ';

describe('parseYouTubeUrl', () => {
  it.each([
    ['watch standar', `https://www.youtube.com/watch?v=${VIDEO_ID}`],
    ['watch tanpa www', `https://youtube.com/watch?v=${VIDEO_ID}`],
    ['watch seluler', `https://m.youtube.com/watch?v=${VIDEO_ID}`],
    ['watch dengan parameter tambahan', `https://www.youtube.com/watch?v=${VIDEO_ID}&t=42s&list=PL123`],
    ['watch dengan parameter sebelum v', `https://www.youtube.com/watch?feature=share&v=${VIDEO_ID}`],
    ['youtu.be', `https://youtu.be/${VIDEO_ID}`],
    ['youtu.be dengan waktu', `https://youtu.be/${VIDEO_ID}?t=10`],
    ['shorts', `https://www.youtube.com/shorts/${VIDEO_ID}`],
    ['embed', `https://www.youtube.com/embed/${VIDEO_ID}`],
    ['live', `https://www.youtube.com/live/${VIDEO_ID}?feature=share`],
    ['youtube-nocookie', `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`],
    ['tanpa protokol', `www.youtube.com/watch?v=${VIDEO_ID}`],
    ['musik', `https://music.youtube.com/watch?v=${VIDEO_ID}`],
    ['spasi di awal dan akhir', `  https://youtu.be/${VIDEO_ID}  `],
  ])('menerima format %s', (_, input) => {
    const result = parseYouTubeUrl(input);

    expect(result.valid).toBe(true);
    expect(result.error).toBe('');
    expect(result.videoId).toBe(VIDEO_ID);
    expect(result.canonicalUrl).toBe(`https://www.youtube.com/watch?v=${VIDEO_ID}`);
    expect(result.embedUrl).toBe(
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
    );
  });

  it('menerima ID dengan karakter -, _, dan angka', () => {
    const result = parseYouTubeUrl('https://youtu.be/aqz-KE-bpKQ');

    expect(result.valid).toBe(true);
    expect(result.videoId).toBe('aqz-KE-bpKQ');
  });

  it.each([
    ['kosong', '', /wajib diisi/i],
    ['hanya spasi', '   ', /wajib diisi/i],
    ['bukan string', null, /wajib diisi/i],
    ['mengandung spasi', `https://youtu.be/${VIDEO_ID} extra`, /tidak boleh mengandung spasi/i],
    ['domain lain', `https://vimeo.com/${VIDEO_ID}`, /youtube\.com atau youtu\.be/i],
    ['domain mirip', `https://www.youtube.com.evil.com/watch?v=${VIDEO_ID}`, /youtube\.com atau youtu\.be/i],
    ['subdomain asing', `https://notyoutube.com/watch?v=${VIDEO_ID}`, /youtube\.com atau youtu\.be/i],
    ['skema berbahaya', `javascript:alert(1)//youtu.be/${VIDEO_ID}`, /Format link tidak dikenali/i],
    ['bukan URL', 'bukan-link-youtube', /youtube\.com atau youtu\.be/i],
    ['URL rusak', 'https://', /Format link tidak dikenali/i],
    ['playlist', 'https://www.youtube.com/playlist?list=PL1234567890', /bukan playlist/i],
    ['kanal', 'https://www.youtube.com/@padeco2026', /belum lengkap/i],
    ['watch tanpa v', 'https://www.youtube.com/watch', /belum lengkap/i],
    ['youtu.be tanpa ID', 'https://youtu.be/', /belum lengkap/i],
    ['shorts tanpa ID', 'https://www.youtube.com/shorts/', /belum lengkap/i],
    ['ID terlalu pendek', 'https://youtu.be/abc', /ID video YouTube tidak valid/i],
    ['ID terlalu panjang', `https://youtu.be/${VIDEO_ID}X`, /ID video YouTube tidak valid/i],
    ['ID karakter ilegal', 'https://www.youtube.com/watch?v=abc$efghijk', /ID video YouTube tidak valid/i],
  ])('menolak input %s', (_, input, expectedError) => {
    const result = parseYouTubeUrl(input);

    expect(result.valid).toBe(false);
    expect(result.videoId).toBeNull();
    expect(result.error).toMatch(expectedError);
  });

  it('tidak membocorkan properti URL saat tidak valid', () => {
    const result = parseYouTubeUrl('https://example.com/video');

    expect(result).toEqual({
      valid: false,
      videoId: null,
      error: expect.any(String),
    });
  });
});

describe('getYouTubeThumbnailUrls', () => {
  it('mengembalikan maxresdefault lalu hqdefault sebagai fallback', () => {
    expect(getYouTubeThumbnailUrls(VIDEO_ID)).toEqual([
      `https://i.ytimg.com/vi/${VIDEO_ID}/maxresdefault.jpg`,
      `https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`,
    ]);
  });
});
