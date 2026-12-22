import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useEventSocket } from '../hooks/useEventSocket';
import { useCountdown, mmss } from '../hooks/useCountdown';
import { Countdown, LiveDot } from '../components/Live';
import SeatMap from '../components/SeatMap';
import Poster from '../components/Poster';
import EventCard from '../components/EventCard';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Badge from '../components/Badge';
import { Loader, ErrorState } from '../components/States';
import { CATEGORY_LABELS, formatDateTime, formatPrice, ticketsWord } from '../utils/format';

export default function EventPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading, reload, setData } = useApi(`/events/${id}`);
  const similar = useApi(`/events/${id}/similar`);
  const [statuses, setStatuses] = useState({});
  const [cart, setCart] = useState({ items: [], total: 0, expiresAt: null });
  const [changed, setChanged] = useState(new Set());
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [standing, setStanding] = useState(null); // сектор, для якого обирають кількість
  const [qty, setQty] = useState(1);
  const [viewers, setViewers] = useState(0);
  const left = useCountdown(cart.expiresAt);

  const loadSeats = useCallback(async () => {
    const s = await api(`/events/${id}/seats`);
    setStatuses(s.seats);
    if (user) setCart(await api(`/events/${id}/cart`));
  }, [id, user]);

  useEffect(() => { loadSeats().catch(() => {}); }, [loadSeats]);

  // Таймер бронювання вичерпано — місця звільняє сервер, оновлюємо карту
  useEffect(() => {
    if (cart.expiresAt && left === 0) {
      setNotice('Час бронювання вичерпано, місця повернулися в продаж. Оберіть їх ще раз.');
      loadSeats();
    }
  }, [left, cart.expiresAt, loadSeats]);

  // Оновлення в реальному часі від інших покупців
  useEventSocket(id, (msg) => {
    if (msg.cancelled) { reload(); return; }
    setStatuses((prev) => {
      const next = { ...prev };
      for (const k of msg.released || []) if (next[k] !== 'mine') delete next[k];
      for (const k of msg.held || []) if (next[k] !== 'mine') next[k] = 'held';
      for (const k of msg.sold || []) if (next[k] !== 'mine') next[k] = 'sold';
      return next;
    });
    if (msg.prices) setData((d) => (d ? { ...d, prices: msg.prices } : d));
    const keys = [...(msg.held || []), ...(msg.sold || []), ...(msg.released || [])];
    setChanged(new Set(keys));
    setTimeout(() => setChanged(new Set()), 450);
  }, setViewers);

  const requireLogin = () => {
    if (user) return true;
    navigate('/login', { state: { from: `/events/${id}` } });
    return false;
  };

  async function toggleSeat(seatKey, { status }) {
    if (!requireLogin() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      if (status === 'mine') await api(`/events/${id}/hold`, { method: 'DELETE', body: { seats: [seatKey] } });
      else await api(`/events/${id}/hold`, { method: 'POST', body: { seats: [seatKey] } });
      await loadSeats();
    } catch (e) {
      setNotice(e.message);
      await loadSeats();
    } finally {
      setBusy(false);
    }
  }

  async function holdStanding() {
    setBusy(true);
    try {
      await api(`/events/${id}/hold`, { method: 'POST', body: { sectorId: standing.id, quantity: qty } });
      setStanding(null);
      await loadSeats();
    } catch (e) {
      setNotice(e.message);
      setStanding(null);
    } finally {
      setBusy(false);
    }
  }

  // Повний або пільговий тариф для місця в кошику
  async function changeFare(seatKey, fare) {
    setBusy(true);
    setNotice(null);
    try {
      setCart(await api(`/events/${id}/hold/fare`, { method: 'PATCH', body: { seatKey, fare } }));
    } catch (e) {
      setNotice(e.message);
      await loadSeats();
    } finally {
      setBusy(false);
    }
  }

  async function clearCart() {
    await api(`/events/${id}/hold`, { method: 'DELETE', body: {} });
    await loadSeats();
  }

  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const { event, prices, factors } = data;
  const onSale = event.status === 'published' && new Date(event.date) > new Date();

  return (
    <div className="flex flex-col gap-10">
      <section>
        <div className="group relative overflow-hidden rounded-[40px] border border-white/10 bg-teal text-white shadow-[0_60px_120px_-60px_rgba(0,0,0,1)]">
          <Poster event={event} label={false} animate className="absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden />
          <div className="relative flex min-h-[340px] flex-col justify-between gap-10 p-6 sm:min-h-[420px] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="eyebrow eyebrow-light">{CATEGORY_LABELS[event.category]}</span>
                {event.status !== 'published' && <Badge status={event.status} />}
              </div>
              {viewers > 0 && onSale && (
                <span className="flex items-center gap-2 glass rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase backdrop-blur">
                  <LiveDot className="text-gold" />
                  {viewers === 1 ? 'Зараз дивитесь лише ви' : `Зараз переглядають: ${viewers}`}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h1 className="max-w-3xl text-5xl font-semibold sm:text-7xl">{event.title}</h1>
              <div className="flex flex-col items-end gap-4">
                <div className="text-right leading-none">
                  <span className="block font-display text-6xl font-semibold">{String(new Date(event.date).getDate()).padStart(2, '0')}</span>
                  <span className="mt-2 block text-[12px] font-semibold tracking-[0.14em] uppercase">
                    {new Date(event.date).toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })}
                  </span>
                </div>
                {onSale && <Countdown to={event.date} light />}
              </div>
            </div>
          </div>
        </div>

        {event.posterCredit?.author && (
          <p className="mt-2 text-right text-xs text-muted">
            Фото: <a href={event.posterCredit.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{event.posterCredit.author}</a> / Unsplash
          </p>
        )}

        <div className="mt-8 grid gap-8 md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-4">
            <p className="eyebrow">Про подію</p>
            {event.description && <p className="max-w-prose text-lg leading-relaxed text-ink-soft">{event.description}</p>}
            {onSale && factors.early < 1 && (
              <p className="border-l-2 border-ok pl-3 text-sm text-ok">
                Діє знижка за ранню покупку {Math.round((1 - factors.early) * 100)} % — до події ще {factors.days} днів.
              </p>
            )}
            {onSale && data.fares?.length > 1 && (
              <p className="border-l-2 border-ice pl-3 text-sm text-ink-soft">
                Пільгові квитки: {data.fares.filter((f) => f.discount).map((f) => `${f.label.toLowerCase()} −${f.discount} %`).join(', ')}.
                Тариф обирається для кожного місця в кошику після <Link to="/benefits" className="underline underline-offset-2 hover:text-ink">підтвердження пільги</Link>; на вході покажіть документ.
              </p>
            )}
            {onSale && factors.demand > 1 && (
              <p className="border-l-2 border-accent pl-3 text-sm text-accent">
                Зал заповнений на {Math.round(factors.occupancy * 100)} %, тому ціни зросли на {Math.round((factors.demand - 1) * 100)} %.
              </p>
            )}
          </div>
          <dl className="glass divide-y divide-line rounded-[28px] px-5 text-[15px]">
            {[
              ['Коли', formatDateTime(event.date)],
              ['Де', `${event.venueName}, ${event.city}${event.address ? `, ${event.address}` : ''}`],
              ['Тривалість', `${Math.floor(event.durationMin / 60)} год ${event.durationMin % 60 ? `${event.durationMin % 60} хв` : ''}`],
              ['Вільних місць', `${event.available} з ${event.capacity}`],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[120px_1fr] gap-4 py-3">
                <dt className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="hall-title" className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="glass min-w-0 rounded-[32px] p-6">
          <p className="eyebrow">Оберіть місця</p>
          <h2 id="hall-title" className="mt-2 mb-1 text-3xl font-semibold">Схема залу</h2>
          <p className="mb-2 text-sm text-muted">
            {onSale ? 'Натисніть на місце, щоб додати його в кошик. Зайняті місця оновлюються в реальному часі.'
              : event.status === 'cancelled' ? 'Подію скасовано. Кошти за квитки повернуто покупцям.' : 'Продаж квитків закрито.'}
          </p>
          <SeatMap sectors={event.sectors} statuses={statuses} prices={prices} readOnly={!onSale}
            changed={changed} onSeatClick={toggleSeat}
            onStandingClick={(s) => { if (requireLogin()) { setQty(1); setStanding(s); } }} />
        </div>

        <aside className="glass-strong flex flex-col gap-3 self-start rounded-[32px] p-6 text-white lg:sticky lg:top-24" aria-live="polite">
          <p className="eyebrow eyebrow-light">Замовлення</p>
          <h2 className="text-3xl font-semibold">Ваш кошик</h2>
          {notice && <p className="rounded-sm bg-danger px-3 py-2 text-sm">{notice}</p>}
          {cart.items.length === 0 ? (
            <p className="text-sm text-white/70">Оберіть місця на схемі. В одному замовленні — до 6 квитків.</p>
          ) : (
            <>
              <ul className="flex flex-col divide-y divide-white/10">
                {cart.items.map((i) => (
                  <li key={i.seatKey} className="flex flex-col gap-1.5 py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span><span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: i.color }} />{i.sectorName} · {i.label}</span>
                      <span className="text-right font-semibold tabular-nums">
                        {i.price !== i.fullPrice && <s className="mr-1.5 font-normal text-white/45">{formatPrice(i.fullPrice)}</s>}
                        {formatPrice(i.price)}
                      </span>
                    </div>
                    {cart.fares?.length > 1 && (
                      <select aria-label={`Тариф: ${i.sectorName}, ${i.label}`} value={i.fare} disabled={busy}
                        onChange={(e) => changeFare(i.seatKey, e.target.value)}
                        className="h-8 w-full rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white outline-none focus:border-white/50">
                        {cart.fares.map((f) => (
                          <option key={f.id} value={f.id} disabled={!f.verified}>
                            {f.label}{f.discount ? ` −${f.discount} %` : ''}{f.verified ? '' : ' · потрібне підтвердження'}
                          </option>
                        ))}
                      </select>
                    )}
                  </li>
                ))}
              </ul>
              {cart.fares?.some((f) => !f.verified) && (
                <p className="text-xs text-white/60">
                  Маєте право на пільгу? <Link to="/benefits" className="underline underline-offset-2 hover:text-white">Підтвердьте документ</Link>, і пільговий тариф відкриється.
                </p>
              )}
              <div className="flex items-baseline justify-between border-t border-white/20 pt-3">
                <span>{ticketsWord(cart.items.length)}</span>
                <span className="font-display text-3xl font-semibold">{formatPrice(cart.total)}</span>
              </div>
              <p className={`text-sm ${left < 60 ? 'font-semibold text-gold' : 'text-white/70'}`}>
                Місця заброньовано за вами ще <span className="font-bold tabular-nums">{mmss(left)}</span>
              </p>
              <Button size="lg" arrow onClick={() => navigate(`/checkout/${id}`)}>Перейти до оплати</Button>
              <button className="text-sm text-white/70 underline-offset-2 hover:underline" onClick={clearCart}>Очистити кошик</button>
            </>
          )}
        </aside>
      </section>

      {similar.data?.events.length > 0 && (
        <section aria-labelledby="similar-title">
          <p className="eyebrow">Що ще подивитися</p>
          <h2 id="similar-title" className="mt-2 mb-5 text-4xl font-semibold">Схожі події</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similar.data.events.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        </section>
      )}

      <Modal open={Boolean(standing)} onClose={() => setStanding(null)} title={standing?.name}
        footer={<>
          <Button variant="outline" onClick={() => setStanding(null)}>Скасувати</Button>
          <Button loading={busy} onClick={holdStanding}>Додати {ticketsWord(qty)}</Button>
        </>}>
        <p className="mb-4 text-muted">Вхід без фіксованих місць. Ціна квитка — {formatPrice(prices[standing?.id] || 0)}.</p>
        <div className="flex items-center justify-center gap-4">
          <Button variant="outline" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Менше">−</Button>
          <span className="w-12 text-center font-display text-4xl font-semibold tabular-nums" aria-live="polite">{qty}</span>
          <Button variant="outline" onClick={() => setQty((q) => Math.min(6, q + 1))} aria-label="Більше">+</Button>
        </div>
        <p className="mt-4 text-center font-semibold">Разом: {formatPrice((prices[standing?.id] || 0) * qty)}</p>
      </Modal>
    </div>
  );
}
