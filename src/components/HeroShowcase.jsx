import { useRef } from 'react';
import { Play, Sparkles, Users } from 'lucide-react';
import { padTwo } from '../utils/format';

const CIRCULAR_TEXT = 'KARYA DIGITAL • PADECO 2026 • KARYA DIGITAL • PADECO 2026 • ';

/**
 * Komposisi visual di sisi kanan Hero: kolase kartu karya, logo, dan badge.
 * Bersifat dekoratif (aria-hidden) dan memiliki parallax halus mengikuti kursor.
 */
export function HeroShowcase({ totalWorks = 0 }) {
  const showcaseRef = useRef(null);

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
      aria-hidden="true"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="hv-orbit" />
      <div className="hv-blob" />

      <div className="hv-panel">
        <span className="hv-panel-ring" />
        <span className="hv-panel-mark">PADECO</span>
        <span className="hv-panel-year">2026</span>
      </div>

      <div className="hv-float hv-logo">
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

      <div className="hv-float hv-badge">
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
            src="https://i.ytimg.com/vi/WhWc3b3KhnY/maxresdefault.jpg"
            alt=""
            loading="eager"
            fetchPriority="high"
            onError={(event) => {
              event.currentTarget.src = 'https://i.ytimg.com/vi/WhWc3b3KhnY/hqdefault.jpg';
            }}
          />
          <div className="hv-thumb-shade" />
          <span className="hv-thumb-tag">Karya terbaru</span>
          <span className="hv-play">
            <Play />
          </span>
        </div>

        <div className="hv-card-body">
          <div className="hv-avatars">
            <span>NC</span>
            <span>RP</span>
            <span>SP</span>
          </div>
          <div className="min-w-0">
            <p className="hv-card-title">Tim Nusantara Creative</p>
            <p className="hv-card-meta">SMAN 1 Cilegon · 3 nama</p>
          </div>
        </div>

        <div className="hv-card-foot">
          <span className="hv-foot-dot" />
          <span>Tampil di galeri publik</span>
          <span className="hv-foot-arrow">↗</span>
        </div>
      </div>

      <div className="hv-float hv-stat">
        <span className="hv-stat-icon">
          <Users />
        </span>
        <div className="min-w-0">
          <p className="hv-stat-label">Karya terkumpul</p>
          <p className="hv-stat-value">
            {padTwo(totalWorks)} <span>karya</span>
          </p>
        </div>
        <span className="hv-stat-live" />
      </div>

      <div className="hv-float hv-yt">
        <span className="hv-yt-icon">
          <Play />
        </span>
        <span>Tonton di YouTube</span>
      </div>

      <svg className="hv-spark hv-spark-1" viewBox="0 0 24 24" focusable="false">
        <path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0Z" />
      </svg>
      <svg className="hv-spark hv-spark-2" viewBox="0 0 24 24" focusable="false">
        <path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0Z" />
      </svg>
    </div>
  );
}
