import { useEffect, useMemo, useRef } from 'react';

// Перший екран головної: темна сцена з променями прожекторів, що повільно хитаються,
// пилинками у світлі, теплою плямою світла на підлозі сцени і величезним написом EVENTPASS,
// який «світиться» згори вниз. Сцена злегка зсувається за вказівником миші (паралакс).
// children — скляні панелі поверх сцени (пошук, категорії, жива стрічка).

const BEAMS = [
  { left: '2%', angle: '-24deg', dur: '13s', warm: false },
  { left: '18%', angle: '-12deg', dur: '17s', warm: true },
  { left: '36%', angle: '-3deg', dur: '11s', warm: false },
  { left: '52%', angle: '6deg', dur: '15s', warm: false },
  { left: '66%', angle: '14deg', dur: '19s', warm: true },
  { left: '82%', angle: '24deg', dur: '12s', warm: false },
];

// Детерміновані «випадкові» пилинки, щоб сцена не стрибала між рендерами
function makeDust(n) {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, () => ({
    left: `${5 + r() * 90}%`,
    top: `${25 + r() * 70}%`,
    size: 1 + r() * 2.2,
    dur: `${9 + r() * 12}s`,
    delay: `${-r() * 20}s`,
    dx: `${(r() - 0.5) * 80}px`,
    o: 0.35 + r() * 0.5,
  }));
}

export default function StageHero({ children }) {
  const ref = useRef(null);
  const dust = useMemo(() => makeDust(38), []);

  // Паралакс без перемальовування React: лише CSS-змінні --mx, --my від −1 до 1
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { el.style.setProperty('--mx', x.toFixed(3)); el.style.setProperty('--my', y.toFixed(3)); });
    };
    const leave = () => { el.style.setProperty('--mx', 0); el.style.setProperty('--my', 0); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, []);

  const layer = (depth) => ({
    transform: `translate3d(calc(var(--mx, 0) * ${depth}px), calc(var(--my, 0) * ${depth * 0.6}px), 0)`,
    transition: 'transform .6s cubic-bezier(.2,.8,.2,1)',
  });

  return (
    <section ref={ref} aria-labelledby="hero-title"
      className="relative isolate overflow-hidden rounded-[40px] border border-white/10 bg-[#050813] shadow-[0_60px_120px_-60px_rgba(0,0,0,1)]">
      {/* Тло: світло згори, синя глибина */}
      <div className="absolute inset-0 -z-10" aria-hidden
        style={{ background: 'radial-gradient(80% 60% at 50% -5%, rgba(120,160,235,.45), transparent 60%), radial-gradient(60% 45% at 50% 100%, rgba(240,190,120,.28), transparent 70%), linear-gradient(180deg, #0B1430 0%, #050813 70%)' }} />

      {/* Плями світла, що дрейфують */}
      <div className="absolute inset-0 -z-10" aria-hidden style={layer(-10)}>
        <div className="glow-blob" style={{ left: '-10%', top: '-20%', width: '55%', height: '60%', background: 'rgba(110,150,240,.35)', '--dur': '24s', '--dx': '80px', '--dy': '50px' }} />
        <div className="glow-blob" style={{ right: '-10%', top: '10%', width: '45%', height: '55%', background: 'rgba(150,120,255,.22)', '--dur': '28s', '--dx': '-70px', '--dy': '40px' }} />
        <div className="glow-blob" style={{ left: '25%', bottom: '-25%', width: '50%', height: '45%', background: 'rgba(240,180,100,.35)', '--dur': '20s', '--dx': '60px', '--dy': '-30px' }} />
      </div>

      {/* Промені прожекторів */}
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden style={layer(-18)}>
        {BEAMS.map((b) => (
          <div key={b.left} className={`beam ${b.warm ? 'warm' : ''}`} style={{ left: b.left, '--angle': b.angle, '--dur': b.dur }}><i /></div>
        ))}
      </div>

      {/* Пилинки у світлі */}
      <div className="absolute inset-0 -z-10" aria-hidden style={layer(-28)}>
        {dust.map((d, i) => (
          <span key={i} className="dust" style={{ left: d.left, top: d.top, width: d.size, height: d.size, '--dur': d.dur, '--delay': d.delay, '--dx': d.dx, '--o': d.o }} />
        ))}
      </div>

      {/* Пляма світла на підлозі сцени */}
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3" aria-hidden
        style={{ background: 'radial-gradient(50% 70% at 50% 100%, rgba(255,214,150,.45), transparent 70%)' }} />

      {/* Величезний напис, що світиться згори вниз */}
      <div className="pointer-events-none absolute inset-x-0 top-[17%] -z-10 overflow-hidden px-[3%]" aria-hidden style={layer(14)}>
        <svg viewBox="0 0 1000 150" className="rise-in block w-full">
          <defs>
            <linearGradient id="hero-word" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="0.45" stopColor="#DCE8FF" stopOpacity="0.7" />
              <stop offset="1" stopColor="#9EC5FF" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          <text x="0" y="132" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="url(#hero-word)"
            style={{ fontFamily: 'Unbounded, sans-serif', fontWeight: 900, fontSize: 168 }}>EVENTPASS</text>
        </svg>
      </div>

      <h1 id="hero-title" className="sr-only">EventPass — квитки на концерти, вистави, стендапи та конференції</h1>
      <div className="relative">{children}</div>
    </section>
  );
}
