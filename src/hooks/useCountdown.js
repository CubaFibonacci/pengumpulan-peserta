import { useEffect, useState } from 'react';

function calculateTimeLeft(targetTime) {
  const distance = targetTime - Date.now();

  if (distance <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }

  return {
    days: Math.floor(distance / 86_400_000),
    hours: Math.floor((distance / 3_600_000) % 24),
    minutes: Math.floor((distance / 60_000) % 60),
    seconds: Math.floor((distance / 1_000) % 60),
    isExpired: false,
  };
}

/**
 * Hitung mundur real-time menuju tenggat.
 * @param {string} targetIso
 */
export function useCountdown(targetIso) {
  const targetTime = new Date(targetIso).getTime();
  const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(targetTime));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft(calculateTimeLeft(targetTime));
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [targetTime]);

  return timeLeft;
}
