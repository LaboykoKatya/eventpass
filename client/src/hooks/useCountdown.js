import { useEffect, useState } from 'react';

// Скільки секунд залишилось до моменту `until`.
// Значення обчислюється під час кожного рендера, тому одразу правильне після зміни `until`;
// таймер лише змушує компонент перемальовуватися щосекунди.
export function useCountdown(until) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.floor((new Date(until) - Date.now()) / 1000)) : 0;
}

export const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
