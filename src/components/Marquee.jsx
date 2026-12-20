import { Sparkles } from 'lucide-react';

const ITEMS = [
  'PADECO 2026',
  'Generasi Berkarakter',
  'Wujudkan Semangat Lewat Karya Digital',
  'Fakultas Ilmu Komputer · Universitas Al-Khairiyah',
];

/**
 * Pita berjalan bertema PADECO. Dekoratif — teks tema juga tersedia di Footer.
 */
export function Marquee() {
  return (
    <div className="marquee-band" aria-hidden="true">
      <div className="marquee-track">
        {[0, 1].map((groupIndex) => (
          <div key={groupIndex} className="marquee-group">
            {ITEMS.map((item) => (
              <span key={`${groupIndex}-${item}`} className="marquee-item">
                <span>{item}</span>
                <Sparkles size={14} strokeWidth={2} className="text-periwinkle" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
