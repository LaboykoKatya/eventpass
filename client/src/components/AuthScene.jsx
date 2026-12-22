import { useEffect, useMemo, useRef } from 'react';

// Ліва частина сторінок входу й реєстрації: монохромна «вітрина».
// Позаду — величезне слово, що згасає донизу; посередині — скляна арка, крізь яку слово розмивається;
// з арки «виходить» об'ємний перламутровий квиток, який повільно ширяє й нахиляється за курсором.

// Детермінований «QR-візерунок» для корінця квитка (не справжній код, лише графіка)
function qrCells(n = 11, seed = 42) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const finder = (x, y) => [[0, 0], [n - 3, 0], [0, n - 3]].some(([fx, fy]) => x >= fx && x < fx + 3 && y >= fy && y < fy + 3);
  const cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (finder(x, y) || r() > 0.52) cells.push([x, y]);
  return cells;
}

const LAYERS = 7; // шари «товщини» квитка

export default function AuthScene({ word = 'ВХІД', title, text }) {
  const ref = useRef(null);
  const cells = useMemo(() => qrCells(), []);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e) => {
      const b = el.getBoundingClientRect();
      const x = ((e.clientX - b.left) / b.width - 0.5) * 2;
      const y = ((e.clientY - b.top) / b.height - 0.5) * 2;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { el.style.setProperty('--tx', x.toFixed(3)); el.style.setProperty('--ty', y.toFixed(3)); });
    };
    const leave = () => { el.style.setProperty('--tx', 0); el.style.setProperty('--ty', 0); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, []);

  const face = (
    <div className="auth-ticket-face">
      <div className="flex items-center justify-between text-[9px] font-semibold tracking-[0.22em]">
        <span>✦ EVENTPASS</span><span>№ 0427</span>
      </div>
      <p className="mt-5 text-[8px] tracking-[0.2em] uppercase opacity-60">Концерт · 20:00</p>
      <p className="mt-1 font-display text-[46px] leading-[0.85] font-semibold tracking-tight">НІЧНА<br />СЦЕНА</p>
      <div className="mt-4 grid grid-cols-3 gap-2 text-[8px] tracking-[0.16em] uppercase">
        {[['Ряд', '07'], ['Місце', '12'], ['Сектор', 'A']].map(([k, v]) => (
          <div key={k}><p className="opacity-55">{k}</p><p className="font-display text-lg leading-none tracking-normal">{v}</p></div>
        ))}
      </div>
      <div className="auth-ticket-tear" aria-hidden />
      <div className="flex items-end justify-between gap-3">
        <svg viewBox="0 0 11 11" className="size-[62px]" shapeRendering="crispEdges" aria-hidden>
          {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
        <p className="text-right text-[8px] leading-relaxed tracking-[0.16em] uppercase opacity-60">Скануйте<br />на вході</p>
      </div>
    </div>
  );

  return (
    <div ref={ref} className="auth-scene relative isolate hidden min-h-[600px] overflow-hidden bg-[#06080D] md:block">
      {/* Світло згори, як у вітрині */}
      <div className="absolute inset-0 -z-10" aria-hidden
        style={{ background: 'radial-gradient(60% 45% at 50% 0%, rgba(255,255,255,.16), transparent 70%), radial-gradient(70% 40% at 50% 105%, rgba(158,197,255,.10), transparent 70%)' }} />

      {/* Величезне слово позаду, що згасає донизу */}
      <svg viewBox="0 0 1000 330" className="absolute inset-x-[4%] top-[7%] -z-10 w-[92%]" aria-hidden>
        <defs>
          <linearGradient id="auth-word" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="0.55" stopColor="#C9CFDA" stopOpacity="0.55" />
            <stop offset="1" stopColor="#8D96AD" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <text x="0" y="318" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="url(#auth-word)"
          style={{ fontFamily: 'Oswald, sans-serif', fontWeight: 700, fontSize: 360 }}>{word}</text>
      </svg>

      {/* Скляна арка: слово позаду неї розмивається */}
      <div className="auth-arch absolute bottom-[-2px] left-1/2 top-[21%] w-[60%] -translate-x-1/2" aria-hidden />

      {/* Квиток, що виходить з арки */}
      <div className="absolute left-1/2 top-[13%] -translate-x-1/2" style={{ perspective: '1100px' }} aria-hidden>
        <div className="auth-ticket-float">
          <div className="auth-ticket">
            {Array.from({ length: LAYERS }, (_, i) => (
              <div key={i} className="auth-ticket-layer" style={{ transform: `translateZ(${-(i + 1) * 1.2}px)`, filter: `brightness(${0.62 - i * 0.04})` }} />
            ))}
            {face}
            <div className="auth-ticket-sheen" />
          </div>
          <div className="auth-ticket-shadow" />
        </div>
      </div>

      {/* Підпис унизу арки — як ціна й кнопка в референсі */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-gradient-to-t from-[#06080D] via-[#06080D]/85 to-transparent px-10 pt-24 pb-10 text-center">
        <p className="font-display text-3xl font-semibold uppercase">{title}</p>
        <p className="max-w-xs text-sm text-white/65">{text}</p>
        <span className="mt-3 h-px w-24 bg-white/50" aria-hidden />
      </div>
    </div>
  );
}
