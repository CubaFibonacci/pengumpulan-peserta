import { CalendarDays } from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { useCountdown } from '../hooks/useCountdown';
import { padTwo } from '../utils/format';

const TIME_UNITS = [
  { key: 'days', label: 'Hari' },
  { key: 'hours', label: 'Jam' },
  { key: 'minutes', label: 'Menit' },
  { key: 'seconds', label: 'Detik' },
];

/**
 * Kartu hitung mundur untuk Hero.
 */
export function HeroCountdown({ deadlineIso = APP_CONFIG.deadlineIso, deadlineLabel = APP_CONFIG.deadlineLabel }) {
  const timeLeft = useCountdown(deadlineIso);

  return (
    <div className="hero-countdown">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-navy-900 text-cream shadow-[0_8px_18px_-10px_rgba(10,29,75,0.8)]">
          <CalendarDays size={18} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-muted">
            Batas pengumpulan
          </p>
          <p className="mt-0.5 text-[13px] font-bold leading-tight text-navy-950 sm:text-sm">
            {deadlineLabel}
          </p>
        </div>
      </div>

      <span className="hidden h-9 w-px shrink-0 bg-navy-900/10 sm:block" aria-hidden="true" />

      {timeLeft.isExpired ? (
        <p className="rounded-xl bg-cream px-3.5 py-2 text-xs font-bold text-navy-900">
          Tenggat pengumpulan telah berakhir
        </p>
      ) : (
        <div
          className="flex items-center gap-1.5"
          role="timer"
          aria-label={`Sisa waktu pengumpulan ${timeLeft.days} hari ${timeLeft.hours} jam ${timeLeft.minutes} menit`}
        >
          {TIME_UNITS.map((unit) => (
            <div key={unit.key} className="countdown-box">
              <span className="countdown-value">{padTwo(timeLeft[unit.key])}</span>
              <span className="countdown-label">{unit.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Status hitung mundur ringkas untuk panel navy di samping formulir.
 */
export function InlineDeadlineStatus({ deadlineIso = APP_CONFIG.deadlineIso }) {
  const timeLeft = useCountdown(deadlineIso);

  if (timeLeft.isExpired) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 text-[11px] font-bold text-cream/85">
        <span className="h-1.5 w-1.5 rounded-full bg-cream/60" aria-hidden="true" />
        Tenggat telah berakhir
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1.5 text-[11px] font-bold tabular-nums text-cream/90">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-periwinkle opacity-70" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-periwinkle" />
      </span>
      Sisa {timeLeft.days} hari {padTwo(timeLeft.hours)}:{padTwo(timeLeft.minutes)}:{padTwo(timeLeft.seconds)}
    </span>
  );
}
