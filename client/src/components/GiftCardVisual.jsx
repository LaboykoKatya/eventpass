import { useRef, useState } from 'react';
import Star from './Star';
import { formatDate, formatPrice } from '../utils/format';

// Фони сертифіката: «Сцена» (холодне світло прожектора), «Сяйво» (крижане сяйво), «Золото» (тепле світло)
const DESIGNS = {
  stage: {
    label: 'Сцена',
    bg: 'radial-gradient(120% 90% at 85% -10%, rgba(158,197,255,.55), transparent 55%), radial-gradient(90% 80% at 0% 110%, rgba(240,194,123,.35), transparent 60%), linear-gradient(135deg, #101B33, #070B14)',
  },
  aurora: {
    label: 'Сяйво',
    bg: 'radial-gradient(80% 70% at 20% 10%, rgba(126,231,255,.55), transparent 60%), radial-gradient(90% 90% at 100% 100%, rgba(164,140,255,.55), transparent 60%), linear-gradient(160deg, #0B1530, #05070E)',
  },
  gold: {
    label: 'Золото',
    bg: 'radial-gradient(110% 90% at 15% 0%, rgba(255,214,150,.75), transparent 55%), radial-gradient(70% 70% at 100% 100%, rgba(240,160,80,.35), transparent 60%), linear-gradient(135deg, #2A1E10, #0C0905)',
  },
};
export const GIFT_DESIGN_LABELS = Object.fromEntries(Object.entries(DESIGNS).map(([k, v]) => [k, v.label]));

// Візуальний подарунковий сертифікат. tilt — картка нахиляється за вказівником миші, по ній біжить відблиск.
export default function GiftCardVisual({ card, tilt = false, className = '' }) {
  const ref = useRef(null);
  const [t, setT] = useState({ x: 0, y: 0, active: false });
  const d = DESIGNS[card.design] || DESIGNS.stage;

  function move(e) {
    if (!tilt || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const r = ref.current.getBoundingClientRect();
    setT({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5, active: true });
  }

  return (
    <div className={`[perspective:1200px] ${className}`}>
      <div
        ref={ref}
        onPointerMove={move}
        onPointerLeave={() => setT({ x: 0, y: 0, active: false })}
        className="relative aspect-[1.6] w-full overflow-hidden rounded-[28px] text-white shadow-[0_40px_80px_-30px_rgba(0,0,0,.8)] ring-1 ring-white/20 transition-transform duration-300 ease-out"
        style={{
          background: d.bg,
          transform: `rotateX(${-t.y * 14}deg) rotateY(${t.x * 18}deg)`,
          transition: t.active ? 'transform .08s linear' : 'transform .6s cubic-bezier(.2,.8,.2,1)',
        }}
      >
        {/* відблиск, що рухається за вказівником */}
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: t.active ? 1 : 0.55,
            background: `radial-gradient(60% 60% at ${50 + t.x * 90}% ${50 + t.y * 90}%, rgba(255,255,255,.28), transparent 60%)`,
          }} />
        {/* тонкі лінії-«промені» */}
        <svg className="absolute inset-0 size-full opacity-25" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden>
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M ${-40 + i * 45} 220 Q ${120 + i * 10} ${60 - i * 4} ${360} ${-20 + i * 12}`} fill="none" stroke="white" strokeWidth="0.5" />
          ))}
        </svg>

        <div className="relative flex h-full flex-col justify-between p-[7%]">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-wide text-[clamp(10px,2.6cqw,15px)] font-extrabold tracking-[0.08em]">EVENTPASS</p>
              <p className="mt-0.5 text-[10px] font-semibold tracking-[0.18em] text-white/70 uppercase">Подарунковий сертифікат</p>
            </div>
            <Star className="size-7 drop-shadow-[0_0_12px_rgba(255,255,255,.7)]" color="#fff" />
          </div>
          <div>
            {card.recipientName && <p className="text-sm text-white/80">Для: <b className="text-white">{card.recipientName}</b></p>}
            <p className="font-display text-[clamp(2.2rem,9vw,3.6rem)] leading-none font-semibold">{formatPrice(card.amount || 0)}</p>
            {card.message && <p className="mt-1 line-clamp-2 max-w-[85%] text-sm text-white/80 italic">«{card.message}»</p>}
          </div>
          <div className="flex items-end justify-between gap-3 text-[11px] tracking-[0.14em] uppercase">
            <span className="font-semibold tracking-[0.2em] normal-case">{card.code || 'EP-••••-••••'}</span>
            <span className="text-white/70">{card.expiresAt ? `до ${formatDate(card.expiresAt, { year: 'numeric' })}` : 'діє 12 місяців'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
