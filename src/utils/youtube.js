const YOUTUBE_HOSTS = new Set(['youtube.com', 'youtu.be', 'youtube-nocookie.com']);
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const ERROR_EMPTY = 'Link YouTube karya wajib diisi.';
const ERROR_SPACE = 'Link YouTube tidak boleh mengandung spasi.';
const ERROR_HOST = 'Gunakan link dari youtube.com atau youtu.be.';
const ERROR_FORMAT = 'Format link tidak dikenali. Contoh: https://youtu.be/xxxxxxxxxxx';
const ERROR_INCOMPLETE = 'Link YouTube belum lengkap. Pastikan link mengarah ke satu video.';
const ERROR_INVALID_ID = 'ID video YouTube tidak valid. Periksa kembali link karyamu.';
const ERROR_PLAYLIST = 'Kumpulkan link video, bukan playlist YouTube.';

/**
 * Memvalidasi dan menormalkan berbagai format link YouTube.
 *
 * Format yang didukung:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/live/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID (tanpa "https://" juga boleh)
 *
 * @param {string} rawValue
 * @returns {{
 *   valid: boolean,
 *   videoId: string | null,
 *   error: string,
 *   canonicalUrl?: string,
 *   embedUrl?: string
 * }}
 */
export function parseYouTubeUrl(rawValue) {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';

  if (!raw) {
    return invalid(ERROR_EMPTY);
  }

  if (/\s/.test(raw)) {
    return invalid(ERROR_SPACE);
  }

  const hasProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(raw);
  if (!hasProtocol && /^[a-z][a-z\d+.-]*:/i.test(raw)) {
    // Menolak skema berbahaya seperti javascript: atau data:
    return invalid(ERROR_FORMAT);
  }

  let url;
  try {
    url = new URL(hasProtocol ? raw : `https://${raw}`);
  } catch {
    return invalid(ERROR_FORMAT);
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    return invalid(ERROR_FORMAT);
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^(www|m|music)\./, '');

  if (!YOUTUBE_HOSTS.has(host)) {
    return invalid(ERROR_HOST);
  }

  const segments = url.pathname.split('/').filter(Boolean);
  let videoId = '';

  if (host === 'youtu.be') {
    videoId = segments[0] ?? '';
  } else if (segments[0] === 'watch') {
    videoId = url.searchParams.get('v') ?? '';
  } else if (segments[0] === 'playlist') {
    return invalid(ERROR_PLAYLIST);
  } else if (['shorts', 'embed', 'live', 'v'].includes(segments[0])) {
    videoId = segments[1] ?? '';
  }

  if (!videoId) {
    return invalid(ERROR_INCOMPLETE);
  }

  // Parameter "v" bisa berisi karakter aneh; pastikan hanya ID video yang sah.
  videoId = videoId.trim();

  if (!VIDEO_ID_PATTERN.test(videoId)) {
    return invalid(ERROR_INVALID_ID);
  }

  return {
    valid: true,
    videoId,
    error: '',
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
  };
}

/**
 * Daftar URL thumbnail YouTube dengan kualitas tertinggi lebih dulu.
 * Komponen gambar akan mencoba URL berikutnya bila terjadi 404.
 *
 * @param {string} videoId
 * @returns {string[]}
 */
export function getYouTubeThumbnailUrls(videoId) {
  return [
    `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  ];
}

function invalid(error) {
  return { valid: false, videoId: null, error };
}
