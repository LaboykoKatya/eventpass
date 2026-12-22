import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useSalesFeed } from '../hooks/useEventSocket';
import { ticketsWord } from '../utils/format';

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// «3 хв тому», «2 год тому», «вчора»
export function timeAgo(date) {
  const s = Math.max(0, Math.round((Date.now() - new Date(date)) / 1000));
  if (s < 45) return 'щойно';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} хв тому`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} год тому`;
  const d = Math.round(h / 24);
  return d === 1 ? 'вчора' : `${d} дн. тому`;
}

// Пульсуюча точка «наживо»
export function LiveDot({ className = '' }) {
  return (
    <span className={`relative inline-flex size-2 ${className}`} aria-hidden>
      <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
      <span className="relative inline-flex size-2 rounded-full bg-current" />
    </span>
  );
}

// Жива стрічка останніх покупок: показує по одній, змінюючись кожні 4 с.
// Нова покупка, що приходить через WebSocket, з'являється одразу.
export function LiveTicker({ className = 'border-b border-line pb-3' }) {
  const { data } = useApi('/events/activity/recent');
  const [items, setItems] = useState([]);
  const [i, setI] = useState(0);
  const [, tick] = useState(0);

  useEffect(() => { if (data) setItems(data.items); }, [data]);
  useSalesFeed((sale) => { setItems((list) => [sale, ...list.filter((x) => x.id !== sale.id)].slice(0, 12)); setI(0); });

  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => { setI((n) => (n + 1) % items.length); tick((n) => n + 1); }, 4000);
    return () => clearInterval(t);
  }, [items.length]);

  const item = items[i];
  if (!item) return null;
  return (
    <div className={`flex min-w-0 items-center gap-3 text-sm ${className}`} aria-live="polite">
      <span className="flex shrink-0 items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-accent uppercase">
        <LiveDot /> Наживо
      </span>
      <p key={item.id + i} className="min-w-0 truncate animate-[ticker-in_0.5s_ease-out] motion-reduce:animate-none">
        Щойно придбали {ticketsWord(item.count)} на{' '}
        <Link to={`/events/${item.eventId}`} className="font-semibold underline-offset-2 hover:underline">{item.eventTitle}</Link>
        <span className="text-muted"> · {item.city} · {timeAgo(item.at)}</span>
      </p>
    </div>
  );
}

// Число, що «набігає» від 0 до значення, коли блок з'являється на екрані (легке сповільнення в кінці)
export function CountUp({ value, duration = 1400, format = (n) => n.toLocaleString('uk-UA') }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(prefersReducedMotion() ? value : 0);

  useEffect(() => {
    if (prefersReducedMotion()) { setShown(value); return; }
    const el = ref.current;
    let raf;
    const run = () => {
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setShown(Math.round(value * eased));
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    let started = false;
    const start = () => { if (!started) { started = true; run(); } };
    const obs = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { start(); obs.disconnect(); } }, { threshold: 0.4 });
    obs.observe(el);
    // Запасний варіант: якщо блок так і не з'явився на екрані (друк, знімок сторінки) — показати кінцеве значення
    const fallback = setTimeout(() => { if (!started) { started = true; setShown(value); } }, 5000);
    window.addEventListener('beforeprint', () => setShown(value), { once: true });
    return () => { obs.disconnect(); cancelAnimationFrame(raf); clearTimeout(fallback); };
  }, [value, duration]);

  return <span ref={ref} className="tabular-nums">{format(shown)}</span>;
}

// Зворотний відлік до початку події: дні, години, хвилини, секунди
export function Countdown({ to, light = false }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, Math.floor((new Date(to) - Date.now()) / 1000));
  if (diff === 0) return null;
  const parts = [
    [Math.floor(diff / 86400), 'дн'],
    [Math.floor((diff % 86400) / 3600), 'год'],
    [Math.floor((diff % 3600) / 60), 'хв'],
    [diff % 60, 'с'],
  ];
  return (
    <div className="flex items-end gap-3" role="timer" aria-label="До початку події">
      {parts.map(([n, l]) => (
        <div key={l} className="text-center leading-none">
          <span className="block font-display text-3xl font-semibold tabular-nums">{String(n).padStart(2, '0')}</span>
          <span className={`mt-1 block text-[10px] font-semibold tracking-[0.14em] uppercase ${light ? 'text-white/70' : 'text-muted'}`}>{l}</span>
        </div>
      ))}
    </div>
  );
}
