import { useRef, useState } from 'react';
import { Play, Sparkles, Users } from 'lucide-react';
import { padTwo } from '../utils/format';
import { getYouTubeThumbnailUrls } from '../utils/youtube';

const CIRCULAR_TEXT = 'KARYA DIGITAL • PADECO 2026 • KARYA DIGITAL • PADECO 2026 • ';
const HERO_VIDEO_ID = 'xnADO-xchJ4';
const HERO_VIDEO_URL = 'https://youtu.be/xnADO-xchJ4?si=C0eyNnAwtl1rEJoD';
const HERO_THUMBNAIL_URLS = getYouTubeThumbnailUrls(HERO_VIDEO_ID);

/**
 * Komposisi visual di sisi kanan Hero: kolase kartu karya, logo, dan badge.
 * Memiliki parallax halus mengikuti kursor serta tautan putar ke YouTube.
 */
export function HeroShowcase({ totalWorks = 0 }) {
  const showcaseRef = useRef(null);
  const [thumbIndex, setThumbIndex] = useState(0);

  const handlePointerMove = (event) => {
    if (event.pointerType !== 'mouse') return;
    const node = showcaseRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    node.style.setProperty('--mx', x.toFixed(3));
    node.style.setProperty('--my', y.toFixed(3));
  };

  const handlePointerLeave = () => {
    const node = showcaseRef.current;
    if (!node) return;
    node.style.setProperty('--mx', '0');
    node.style.setProperty('--my', '0');
  };

  return (
    <div
      ref={showcaseRef}
      className="hero-showcase hero-rise"
      style={{ '--delay': '240ms' }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="hv-orbit" aria-hidden="true" />
      <div className="hv-blob" aria-hidden="true" />

      <div className="hv-panel" aria-hidden="true">
        <span className="hv-panel-ring" />
        <span className="hv-panel-mark">PADECO</span>
        <span className="hv-panel-year">2026</span>
      </div>

      <div className="hv-float hv-logo" aria-hidden="true">
        <div className="hv-logo-plate">
          <img
            src="/logo-padeco.png"
            alt=""
            width="512"
            height="512"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        </div>
      </div>

      <div className="hv-float hv-badge" aria-hidden="true">
        <svg className="hv-badge-ring" viewBox="0 0 160 160" focusable="false">
          <defs>
            <path
              id="hv-badge-path"
              d="M80,80 m-59,0 a59,59 0 1,1 118,0 a59,59 0 1,1 -118,0"
            />
          </defs>
          <text className="hv-badge-text">
            <textPath href="#hv-badge-path" startOffset="0" textLength="370" lengthAdjust="spacing">
              {CIRCULAR_TEXT}
            </textPath>
          </text>
        </svg>
        <span className="hv-badge-core">
          <Sparkles />
        </span>
      </div>

      <div className="hv-float hv-card">
        <div className="hv-thumb">
          <img
            src={HERO_THUMBNAIL_URLS[thumbIndex]}
            alt="Thumbnail karya Denis dan Arini"
            loading="eager"
            fetchPriority="high"
            onError={() => {
              if (thumbIndex < HERO_THUMBNAIL_URLS.length - 1) {
                setThumbIndex((index) => index + 1);
              }
            }}
          />
          <div className="hv-thumb-shade" aria-hidden="true" />
          <span className="hv-thumb-tag">Karya terbaru</span>
          <a
            className="hv-play"
            href={HERO_VIDEO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Putar karya Denis dan Arini di YouTube"
          >
            <Play aria-hidden="true" />
          </a>
        </div>

        <div className="hv-card-body">
          <div className="hv-avatars" aria-hidden="true">
            <span>D</span>
            <span>A</span>
          </div>
          <div className="min-w-0">
            <p className="hv-card-title">Denis dan Arini</p>
            <p className="hv-card-meta">Universitas Al-Khairiyah</p>
          </div>
        </div>

        <div className="hv-card-foot">
          <span className="hv-foot-dot" aria-hidden="true" />
          <span>Tampil di galeri publik</span>
          <span className="hv-foot-arrow" aria-hidden="true">↗</span>
        </div>
      </div>

      <div className="hv-float hv-stat">
        <span className="hv-stat-icon" aria-hidden="true">
          <Users />
        </span>
        <div className="min-w-0">
          <p className="hv-stat-label">Karya terkumpul</p>
          <p className="hv-stat-value">
            {padTwo(totalWorks)} <span>karya</span>
          </p>
        </div>
        <span className="hv-stat-live" aria-hidden="true" />
      </div>

      <a
        className="hv-float hv-yt"
        href={HERO_VIDEO_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span className="hv-yt-icon" aria-hidden="true">
          <Play />
        </span>
        <span>Tonton di YouTube</span>
      </a>

      <svg className="hv-spark hv-spark-1" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
        <path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0Z" />
      </svg>
      <svg className="hv-spark hv-spark-2" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
        <path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0Z" />
      </svg>
    </div>
  );
}
