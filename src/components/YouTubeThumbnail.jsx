import { useState } from 'react';
import { getYouTubeThumbnailUrls } from '../utils/youtube';

/**
 * Thumbnail YouTube dengan fallback berlapis:
 * maxresdefault.jpg -> hqdefault.jpg -> kartu gradien bermerek PADECO.
 * Beri `key={videoId}` pada pemakaian agar state fallback ikut direset.
 */
export function YouTubeThumbnail({
  videoId,
  alt = '',
  className = '',
  loading = 'lazy',
  fallbackLabel = 'PADECO',
}) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const urls = getYouTubeThumbnailUrls(videoId);

  if (hasFailed) {
    return (
      <span className={`yt-fallback ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <span className="yt-fallback-ring" aria-hidden="true" />
        <span className="yt-fallback-mark" aria-hidden="true">
          {fallbackLabel}
        </span>
      </span>
    );
  }

  return (
    <img
      src={urls[sourceIndex]}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      onError={() => {
        if (sourceIndex < urls.length - 1) {
          setSourceIndex((index) => index + 1);
        } else {
          setHasFailed(true);
        }
      }}
    />
  );
}
