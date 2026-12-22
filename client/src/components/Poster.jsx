import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_LABELS } from '../utils/format';

// Сцени для категорій: небо, вода під горизонтом, лицьова та зворотна грань стрічки
const SCENES = {
  concert:    { sky: ['#1E3566', '#0A1226'], water: '#070C1A', face: '#EAF2FF', back: '#F0C27B', glow: '#9EC5FF' },
  theatre:    { sky: ['#2A2140', '#0C0A16'], water: '#08070F', face: '#F4EEFF', back: '#E86262', glow: '#F0C27B' },
  standup:    { sky: ['#3A2418', '#120B07'], water: '#0B0705', face: '#FFF4E6', back: '#9EC5FF', glow: '#F0C27B' },
  conference: { sky: ['#13324A', '#081420'], water: '#050D15', face: '#E8FBFF', back: '#22AC88', glow: '#7EE7FF' },
  festival:   { sky: ['#3B2A5C', '#100A20'], water: '#0A0716', face: '#FFF0F6', back: '#B38CFF', glow: '#FFB38A' },
  kids:       { sky: ['#1D4A52', '#0A1C21'], water: '#061317', face: '#F2FFF9', back: '#F0C27B', glow: '#7EE7FF' },
};
const HORIZON = 232;

// Детермінований генератор: однакова подія — однаковий постер
function seeded(str) {
  let h = 2166136261;
  for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t)).join(',')})`;

// Точка кубічної кривої Безьє та її дотична
function bezier(p, t) {
  const u = 1 - t;
  const pt = (k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k];
  const d = (k) => 3 * u * u * (p[1][k] - p[0][k]) + 6 * u * t * (p[2][k] - p[1][k]) + 3 * t * t * (p[3][k] - p[2][k]);
  return { x: pt(0), y: pt(1), dx: d(0), dy: d(1) };
}

// Випадкові параметри сцени — обчислюються один раз для події
function sceneParams(seed) {
  const r = seeded(seed);
  const id = `p${Math.floor(r() * 1e9)}`;
  const curve = [
    [20 + r() * 50, 205 + r() * 15],
    [60 + r() * 90, 20 + r() * 60],
    [230 + r() * 110, 10 + r() * 70],
    [300 + r() * 80, 175 + r() * 40],
  ];
  const ribbon = { curve, width: 24 + r() * 14, twists: 1.2 + r() * 1.3, phase: r() * Math.PI };
  const sphere = { x: 90 + r() * 220, y: 40 + r() * 70, r: 6 + r() * 6 };
  const rx = 60 + r() * 120;
  const rocks = `M ${rx - 40} ${HORIZON} L ${rx} ${HORIZON - 10 - r() * 8} L ${rx + 60} ${HORIZON - 4} L ${rx + 130} ${HORIZON - 16 - r() * 10}
    L ${rx + 200} ${HORIZON - 6} L ${rx + 250} ${HORIZON} Z`;
  return { id, ribbon, sphere, rocks };
}

// Стрічка, що перекручується: ширина й видима грань залежать від кута повороту θ(t).
// Поки cos θ > 0, видно лицьову (світлу) грань, інакше — зворотну (кольорову).
// time — зсув для анімації: стрічка повільно «дихає» і перекручується.
function ribbonGeometry({ curve, width, twists, phase }, s, time = 0) {
  const N = 110, pts = [];
  const sway = Math.sin(time * 0.7) * 6;
  const c2 = time ? curve.map(([x, y], i) => [x + (i === 1 || i === 2 ? sway * (i === 1 ? 1 : -1) : 0), y + (i === 1 ? Math.cos(time * 0.5) * 8 : 0)]) : curve;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const { x, y, dx, dy } = bezier(c2, t);
    const len = Math.hypot(dx, dy) || 1;
    const theta = Math.PI * twists * t + phase + time * 0.45;
    const c = Math.cos(theta);
    const half = ((width * (0.12 + 0.88 * Math.abs(c))) / 2) * (0.75 + 0.25 * Math.sin(Math.PI * t));
    pts.push({ x, y, nx: -dy / len, ny: dx / len, half, c });
  }
  const quads = [];
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    const light = Math.abs(a.c);
    const fill = a.c >= 0 ? mix('#3A4560', s.face, 0.35 + 0.65 * light) : mix('#0A0A14', s.back, 0.45 + 0.55 * light);
    const d = `M${a.x + a.nx * a.half},${a.y + a.ny * a.half}L${b.x + b.nx * b.half},${b.y + b.ny * b.half}L${b.x - b.nx * b.half},${b.y - b.ny * b.half}L${a.x - a.nx * a.half},${a.y - a.ny * a.half}Z`;
    quads.push({ d, fill });
  }
  // Відблиск уздовж краю лицьової грані (окремими шматками, щоб не з'єднувати розірвані ділянки прямою)
  const edges = [];
  let run = [];
  for (const p of pts) {
    if (p.c > 0.35) run.push(`${p.x + p.nx * p.half * 0.85},${p.y + p.ny * p.half * 0.85}`);
    else { if (run.length > 1) edges.push(run.join(' ')); run = []; }
  }
  if (run.length > 1) edges.push(run.join(' '));
  return { quads, edges };
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Анімація для героблоку: ~30 кадрів/с, зупиняється, коли блок не видно або вкладка прихована
function useAnimationTime(enabled, ref) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (!enabled || reducedMotion()) return;
    let raf, last = 0, visible = true;
    const start = performance.now();
    const obs = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    if (ref.current) obs.observe(ref.current);
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - last < 33) return;
      last = now;
      setTime((now - start) / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); obs.disconnect(); };
  }, [enabled, ref]);
  return time;
}

// Легкий паралакс: сцена трохи зсувається за вказівником миші
function useParallax(enabled, ref) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!enabled || reducedMotion()) return;
    const el = ref.current?.parentElement;
    if (!el) return;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      setOffset({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 });
    };
    const leave = () => setOffset({ x: 0, y: 0 });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [enabled, ref]);
  return offset;
}

// Постер події: абстрактна скульптура-стрічка над водою, згенерована з ідентифікатора події.
// Якщо організатор завантажив фото — показується воно (а якщо фото не відкрилося — знову згенерований постер).
// tone — фото тонується у фірмову гаму; при наведенні на картку (клас group) проявляються оригінальні кольори.
// animate — жива стрічка з паралаксом (лише для героблоку).
export default function Poster({ event, className = '', label = true, tone = true, animate = false }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);
  const pos = className.includes('absolute') ? '' : 'relative';
  const seed = event.id || event._id || event.title;
  const params = useMemo(() => sceneParams(seed), [seed]);
  const time = useAnimationTime(animate && !event.posterUrl, ref);
  const par = useParallax(animate, ref);
  const s = SCENES[event.category] || SCENES.concert;

  if (event.posterUrl && !failed) {
    return (
      <div ref={ref} className={`${pos} overflow-hidden bg-gradient-to-br from-[#2B4A8C] via-[#0B1428] to-[#7A5426] ${className}`}>
        <img src={event.posterUrl} alt="" loading="lazy" onError={() => setFailed(true)}
          className={`absolute inset-0 size-full object-cover transition-[filter,transform] duration-700 ease-out group-hover:scale-[1.05] ${tone
            ? 'mix-blend-luminosity contrast-[1.15] brightness-110 grayscale group-hover:mix-blend-normal group-hover:contrast-100 group-hover:brightness-100 group-hover:grayscale-0'
            : ''}`} />
        {label && <Label event={event} />}
      </div>
    );
  }

  const { id, ribbon, sphere, rocks } = params;
  const { quads, edges } = ribbonGeometry(ribbon, s, time);
  const bob = time ? Math.sin(time * 1.3) * 5 : 0;

  const scene = (
    <>
      <path d={rocks} fill="#0A0A09" opacity="0.9" />
      <g transform={`translate(${par.x * 10} ${par.y * 6})`}>
        {quads.map((q, i) => <path key={i} d={q.d} fill={q.fill} stroke={q.fill} strokeWidth="0.7" strokeLinejoin="round" />)}
        {edges.map((e, i) => <polyline key={i} points={e} fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />)}
      </g>
      <circle cx={sphere.x + par.x * 18} cy={sphere.y + bob + par.y * 10} r={sphere.r} fill={`url(#${id}s)`} stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="0.7" />
    </>
  );

  return (
    <div ref={ref} className={`${pos} overflow-hidden ${className}`} aria-hidden>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"
        className={`absolute inset-0 size-full ${animate ? '' : 'transition-transform duration-700 ease-out group-hover:scale-[1.05]'}`}>
        <defs>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={s.sky[0]} /><stop offset="1" stopColor={s.sky[1]} />
          </linearGradient>
          <radialGradient id={`${id}s`} cx="0.35" cy="0.3" r="0.7">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.4" />
          </radialGradient>
          <radialGradient id={`${id}g`}>
            <stop offset="0" stopColor={s.glow} stopOpacity="0.38" />
            <stop offset="1" stopColor={s.glow} stopOpacity="0" />
          </radialGradient>
          <clipPath id={`${id}c`}><rect y={HORIZON} width="400" height={300 - HORIZON} /></clipPath>
        </defs>
        <rect width="400" height="300" fill={`url(#${id}b)`} />
        {/* сяйво за скульптурою */}
        <ellipse cx={200 + par.x * 6} cy="150" rx="170" ry="110" fill={`url(#${id}g)`} />
        <rect y={HORIZON} width="400" height={300 - HORIZON} fill={s.water} />
        {scene}
        {/* віддзеркалення у воді */}
        <g clipPath={`url(#${id}c)`} opacity="0.25">
          <g transform={`translate(0 ${HORIZON * 2}) scale(1 -1)`}>{scene}</g>
        </g>
        <line x1="0" x2="400" y1={HORIZON} y2={HORIZON} stroke="#FFFFFF" strokeOpacity="0.12" />
      </svg>
      {label && <Label event={event} />}
    </div>
  );
}

function Label({ event }) {
  return (
    <span className="absolute top-3 left-3 text-[11px] font-semibold tracking-[0.14em] text-white/85 uppercase">
      {CATEGORY_LABELS[event.category]}
    </span>
  );
}
