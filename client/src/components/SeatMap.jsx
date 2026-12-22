import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '../utils/format';

// Інтерактивна схема залу. Перевикористовується в трьох місцях:
//   1) сторінка події — вибір місць покупцем;
//   2) конструктор залу організатора — попередній перегляд і позначення проходів (mode="edit");
//   3) сторінка квитка — показ місця власника (readOnly + highlight).
//
// statuses: { "P:3:7": "held" | "sold" | "mine" }
export default function SeatMap({
  sectors, statuses = {}, prices = {}, mode = 'select', readOnly = false,
  highlight, changed, onSeatClick, onStandingClick, compact = false,
}) {
  const size = compact ? 14 : 24;
  const gap = compact ? 3 : 5;
  const wrap = useRef(null);
  const [tip, setTip] = useState(null);
  const showTips = mode === 'select' && !compact;
  // Перші ~1,5 с місця з'являються хвилею від сцени; потім клас знімається, щоб не заважати іншим анімаціям
  const [intro, setIntro] = useState(mode === 'select' && !compact);
  useEffect(() => { if (!intro) return; const t = setTimeout(() => setIntro(false), 1600); return () => clearTimeout(t); }, [intro]);

  // Підказка над місцем: сектор, ряд, місце, ціна, статус
  function hover(el, info) {
    if (!showTips || !wrap.current) return;
    const w = wrap.current.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setTip({ ...info, x: r.left - w.left + wrap.current.scrollLeft + r.width / 2, y: r.top - w.top + wrap.current.scrollTop });
  }

  const standing = sectors.filter((s) => s.kind === 'standing');
  const seated = sectors.filter((s) => s.kind !== 'standing');

  return (
    <div ref={wrap} className="relative overflow-x-auto" onPointerLeave={() => setTip(null)}>
      {tip && <SeatTip tip={tip} />}
      <div className="mx-auto flex w-fit min-w-full flex-col items-center gap-5 px-2 py-4">
        <div className="w-3/5 min-w-48 rounded-b-[50%] bg-gradient-to-b from-white/90 to-ice/50 py-2 text-center text-[11px] font-semibold tracking-[0.3em] text-paper uppercase shadow-[0_10px_40px_-6px_rgba(158,197,255,.6)]" aria-hidden>
          Сцена
        </div>

        {standing.length > 0 && (
          <div className="flex flex-wrap justify-center gap-3">
            {standing.map((s) => (
              <StandingZone key={s.id} sector={s} statuses={statuses} price={prices[s.id] ?? s.basePrice}
                disabled={readOnly || mode === 'edit'} highlight={highlight?.startsWith(`${s.id}:GA`)}
                onClick={() => onStandingClick?.(s)} compact={compact} />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-start justify-center gap-x-8 gap-y-5">
          {seated.map((s) => (
            <section key={s.id} aria-label={s.name}>
              <header className="mb-2 flex items-center justify-center gap-2 text-sm">
                <span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />
                <span className="font-display font-semibold tracking-[0.04em] uppercase">{s.name}</span>
                {!compact && <span className="text-muted">{formatPrice(prices[s.id] ?? s.basePrice)}</span>}
              </header>
              <div className="flex flex-col" style={{ gap }}>
                {Array.from({ length: s.rows }, (_, ri) => {
                  const row = ri + 1;
                  return (
                    <div key={row} className="flex items-center" style={{ gap }}>
                      <span className="w-5 text-right text-[10px] text-muted tabular-nums" aria-hidden>{row}</span>
                      <div className="grid" style={{ gridTemplateColumns: `repeat(${s.seatsPerRow}, ${size}px)`, gap }}>
                        {Array.from({ length: s.seatsPerRow }, (_, si) => {
                          const seat = si + 1;
                          const key = `${s.id}:${row}:${seat}`;
                          const isGap = s.gaps?.includes(`${row}-${seat}`);
                          return (
                            <Seat key={key} seatKey={key} sector={s} row={row} seat={seat} size={size}
                              isGap={isGap} status={statuses[key]} mode={mode} readOnly={readOnly}
                              price={prices[s.id] ?? s.basePrice} highlighted={highlight === key}
                              pulse={changed?.has(key)} onClick={onSeatClick} compact={compact}
                              onHover={hover} onLeave={() => setTip(null)}
                              introDelay={intro ? ri * 55 + Math.abs(si - s.seatsPerRow / 2) * 14 : null} />
                          );
                        })}
                      </div>
                      <span className="w-5 text-[10px] text-muted tabular-nums" aria-hidden>{row}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {!compact && mode === 'select' && <Legend />}
      </div>
    </div>
  );
}

function SeatTip({ tip }) {
  const label = { held: 'Хтось оформлює це місце', sold: 'Продано', mine: 'У вашому кошику' }[tip.status] || 'Вільне — натисніть, щоб обрати';
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full pb-2" style={{ left: tip.x, top: tip.y }} role="tooltip">
      <div className="min-w-40 rounded-xl bg-surface/95 px-3 py-2 text-ink shadow-lg ring-1 ring-white/15 backdrop-blur">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          <span className="size-2 rounded-sm" style={{ background: tip.sector.color }} />{tip.sector.name}
        </p>
        <p className="mt-0.5 font-display text-lg leading-tight font-semibold uppercase">Ряд {tip.row} · місце {tip.seat}</p>
        <p className="flex items-baseline justify-between gap-3 text-xs">
          <span className={tip.status && tip.status !== 'mine' ? 'text-muted' : 'text-gold'}>{label}</span>
          {!(tip.status === 'sold' || tip.status === 'held') && <b className="font-display text-sm">{formatPrice(tip.price)}</b>}
        </p>
      </div>
      <div className="mx-auto size-0 border-x-[6px] border-t-[6px] border-x-transparent border-t-surface" />
    </div>
  );
}

function Seat({ seatKey, sector, row, seat, size, isGap, status, mode, readOnly, price, highlighted, pulse, onClick, compact, onHover, onLeave, introDelay }) {
  if (isGap && mode !== 'edit') return <span style={{ width: size, height: size }} aria-hidden />;

  const taken = status === 'held' || status === 'sold';
  const mine = status === 'mine';
  let style = { width: size, height: size, background: sector.color };
  let cls = 'rounded-t-[40%] rounded-b-[18%] transition-transform';

  if (mode === 'edit') {
    style = isGap ? { width: size, height: size } : style;
    cls += isGap ? ' border border-dashed border-held bg-transparent' : '';
  } else if (taken) {
    style = { width: size, height: size };
    cls += ' bg-held/50';
  } else if (mine || highlighted) {
    style = { width: size, height: size, background: 'var(--color-ink)', boxShadow: '0 0 14px 2px rgb(240 194 123 / .65)' };
    cls += ' ring-2 ring-accent ring-offset-1 ring-offset-paper';
  }
  if (pulse) cls += ' seat-changed';
  if (introDelay !== null && introDelay !== undefined) { cls += ' seat-in'; style = { ...style, animationDelay: `${introDelay}ms` }; }

  const disabled = readOnly || (mode === 'select' && taken);
  const state = taken ? 'зайняте' : mine ? 'обране вами' : isGap ? 'прохід' : 'вільне';
  cls += disabled ? ' cursor-default' : ' hover:scale-115 cursor-pointer';

  return (
    <button
      type="button"
      className={cls}
      style={style}
      aria-disabled={disabled || undefined}
      tabIndex={readOnly ? -1 : 0}
      onClick={() => { if (!disabled) onClick?.(seatKey, { sector, row, seat, status }); }}
      onPointerEnter={(e) => onHover?.(e.currentTarget, { sector, row, seat, status, price })}
      onFocus={(e) => onHover?.(e.currentTarget, { sector, row, seat, status, price })}
      onBlur={onLeave}
      aria-label={`${sector.name}, ряд ${row}, місце ${seat}, ${mode === 'edit' ? '' : formatPrice(price) + ', '}${state}`}
      aria-pressed={mine || undefined}
    >
      {!compact && mine && <span className="text-[10px] font-bold text-paper">{seat}</span>}
    </button>
  );
}

function StandingZone({ sector, statuses, price, disabled, onClick, highlight, compact }) {
  const prefix = `${sector.id}:GA:`;
  let taken = 0, mine = 0;
  for (const [k, v] of Object.entries(statuses)) {
    if (!k.startsWith(prefix)) continue;
    if (v === 'mine') mine++; else taken++;
  }
  const left = sector.capacity - taken - mine;
  return (
    <button
      type="button"
      disabled={disabled || left <= 0}
      onClick={onClick}
      className={`flex flex-col items-center justify-center rounded-2xl border-2 text-center transition-colors enabled:hover:bg-white/10 ${compact ? 'min-w-36 px-4 py-3' : 'min-w-56 px-6 py-5'} ${highlight ? 'bg-ink text-paper' : 'bg-card'}`}
      style={{ borderColor: sector.color }}
    >
      <span className="font-display text-lg font-semibold uppercase">{sector.name}</span>
      {!compact && (
        <>
          <span className="text-sm text-muted">{left > 0 ? `вільно ${left} з ${sector.capacity}` : 'розпродано'}</span>
          <span className="mt-1 font-bold">{formatPrice(price)}</span>
          {mine > 0 && <span className="mt-1 text-xs font-semibold text-accent">у кошику: {mine}</span>}
        </>
      )}
    </button>
  );
}

function Legend() {
  const items = [
    ['Вільне (колір сектору)', 'bg-ink-soft'],
    ['Ваш вибір', 'bg-ink ring-2 ring-accent shadow-[0_0_10px_rgba(240,194,123,.7)]'],
    ['Зайняте', 'bg-held/50'],
  ];
  return (
    <ul className="flex flex-wrap justify-center gap-4 text-sm text-muted">
      {items.map(([label, cls]) => (
        <li key={label} className="flex items-center gap-2">
          <span className={`size-3.5 rounded-t-[40%] rounded-b-[18%] ${cls}`} aria-hidden />{label}
        </li>
      ))}
    </ul>
  );
}
