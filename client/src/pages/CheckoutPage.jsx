import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useCountdown, mmss } from '../hooks/useCountdown';
import Button from '../components/Button';
import Badge from '../components/Badge';
import { Loader, ErrorState, EmptyState, PageHeader } from '../components/States';
import { FARE_DOCS, FARE_LABELS, formatDate, formatDateTime, formatPrice, ticketsWord } from '../utils/format';

// Оформлення замовлення. Оплата імітується: платіжні дані не вводяться і не зберігаються.
// Частину або всю суму можна сплатити подарунковим сертифікатом.
export default function CheckoutPage() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const ev = useApi(`/events/${eventId}`);
  const cart = useApi(`/events/${eventId}/cart`);
  const left = useCountdown(cart.data?.expiresAt);
  const [stage, setStage] = useState('review'); // review → paying → done
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [code, setCode] = useState('');
  const [gift, setGift] = useState(null);
  const [giftError, setGiftError] = useState(null);
  const [checking, setChecking] = useState(false);

  async function applyGift(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setChecking(true);
    setGiftError(null);
    try {
      const { giftCard } = await api(`/giftcards/check/${encodeURIComponent(code.trim())}`);
      if (giftCard.status === 'expired') throw new Error('Термін дії сертифіката минув');
      if (giftCard.balance <= 0) throw new Error('На сертифікаті не залишилось коштів');
      setGift(giftCard);
    } catch (err) {
      setGift(null);
      setGiftError(err.message);
    } finally {
      setChecking(false);
    }
  }

  async function pay() {
    setStage('paying');
    setError(null);
    try {
      await new Promise((r) => setTimeout(r, 1200)); // імітація відповіді платіжного шлюзу
      const res = await api('/orders', { method: 'POST', body: { eventId, giftCode: gift?.code } });
      setResult(res);
      setStage('done');
    } catch (e) {
      setError(e.message);
      setStage('review');
      cart.reload();
    }
  }

  if (ev.loading || cart.loading) return <Loader />;
  if (ev.error) return <ErrorState error={ev.error} />;
  const { event } = ev.data;

  if (stage === 'done') return <Success event={event} result={result} />;

  const items = cart.data?.items || [];
  if (items.length === 0 || left === 0) {
    return (
      <EmptyState title={error ? 'Оплату не завершено' : 'Кошик порожній'}
        text={error || 'Час бронювання минув або місця ще не обрано. Поверніться до схеми залу й оберіть місця.'}
        action={<Button to={`/events/${eventId}`}>До схеми залу</Button>} />
    );
  }

  const total = cart.data.total;
  const fullTotal = items.reduce((s, i) => s + i.fullPrice, 0);
  const giftAmount = gift ? Math.min(gift.balance, total) : 0;
  const toPay = total - giftAmount;
  const discountFares = [...new Set(items.filter((i) => i.fare !== 'full').map((i) => i.fare))];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Крок 2 з 2" title="Оформлення замовлення" subtitle={`${event.title} · ${formatDateTime(event.date)}`} />
      <div className="glass overflow-hidden rounded-3xl">
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.seatKey} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
              <span className="flex flex-wrap items-center gap-2">
                <span className="inline-block size-3 rounded-sm" style={{ background: i.color }} />
                {i.sectorName}, {i.label}
                {i.fare !== 'full' && <Badge tone="ice">{FARE_LABELS[i.fare]}</Badge>}
              </span>
              <span className="font-semibold tabular-nums">
                {i.price !== i.fullPrice && <s className="mr-2 font-normal text-muted">{formatPrice(i.fullPrice)}</s>}
                {formatPrice(i.price)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-1.5 border-t border-line bg-white/[0.03] px-5 py-4 text-sm">
          {fullTotal !== total && (
            <div className="flex justify-between text-muted"><dt>Пільгові знижки</dt><dd className="tabular-nums">−{formatPrice(fullTotal - total)}</dd></div>
          )}
          {giftAmount > 0 && (
            <div className="flex justify-between text-gold"><dt>Сертифікат {gift.code}</dt><dd className="tabular-nums">−{formatPrice(giftAmount)}</dd></div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="text-base font-semibold">До сплати карткою</dt>
            <dd className="font-display text-3xl font-semibold">{formatPrice(toPay)}</dd>
          </div>
        </dl>
      </div>

      {discountFares.length > 0 && (
        <p className="mt-4 rounded-2xl border border-ice/30 bg-ice/10 px-4 py-3 text-sm">
          У замовленні є пільгові квитки. На вході покажіть {discountFares.map((f) => FARE_DOCS[f]).join(', ')} — без документа контролер може не пропустити.
        </p>
      )}

      <form onSubmit={applyGift} className="glass mt-4 flex flex-col gap-3 rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="gift" className="font-semibold">Подарунковий сертифікат</label>
          <Link to="/gifts" className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline">Купити сертифікат</Link>
        </div>
        {gift ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gold/10 px-4 py-3 ring-1 ring-gold/30">
            <p className="text-sm">
              <b className="tracking-wider">{gift.code}</b> · залишок {formatPrice(gift.balance)}
              {gift.balance > total && <span className="text-muted"> (після оплати лишиться {formatPrice(gift.balance - total)})</span>}
              <span className="block text-xs text-muted">Діє до {formatDate(gift.expiresAt, { year: 'numeric' })}</span>
            </p>
            <Button type="button" size="sm" variant="ghost" onClick={() => { setGift(null); setCode(''); }}>Прибрати</Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input id="gift" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="EP-XXXX-XXXX" autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-white/5 px-4 tracking-wider outline-none focus:border-ink" />
            <Button type="submit" variant="outline" loading={checking}>Застосувати</Button>
          </div>
        )}
        {giftError && <p className="text-sm text-danger" role="alert">{giftError}</p>}
      </form>

      <div className="glass mt-4 flex flex-col gap-3 rounded-3xl p-5">
        <p className="text-sm">Квитки буде оформлено на <b>{user.name}</b> ({user.email}).</p>
        <p className="border-l-2 border-warn pl-3 text-sm text-ink-soft">
          Демонстраційний режим: оплата імітується, дані картки не потрібні.
        </p>
        {error && <p className="rounded-2xl bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className={`text-sm ${left < 60 ? 'font-semibold text-danger' : 'text-muted'}`}>
            Бронювання діє ще <span className="tabular-nums">{mmss(left)}</span>
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate(`/events/${eventId}`)}>Змінити місця</Button>
            <Button size="lg" loading={stage === 'paying'} onClick={pay}>
              {stage === 'paying' ? 'Обробка платежу' : toPay === 0 ? 'Оплатити сертифікатом' : `Оплатити ${formatPrice(toPay)}`}
            </Button>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        Натискаючи «Оплатити», ви погоджуєтесь з <Link to="/refunds" className="underline">умовами повернення</Link>.
      </p>
    </div>
  );
}

// Святковий момент після оплати: квиток «друкується» з прорізу, навколо розлітаються іскри
function Success({ event, result }) {
  const { order, tickets } = result;
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 text-center">
      <div className="relative w-full max-w-sm pt-2" aria-hidden>
        <div className="sparks absolute inset-0">{Array.from({ length: 14 }, (_, i) => <span key={i} style={{ '--i': i }} />)}</div>
        <div className="relative mx-auto h-3 w-[92%] rounded-full bg-black/60 ring-1 ring-white/10" />
        <div className="relative -mt-1.5 overflow-hidden px-[6%]">
          <div className="ticket-print glass-strong rounded-b-3xl px-6 pt-6 pb-5 text-left">
            <p className="eyebrow">Квиток · {ticketsWord(tickets.length)}</p>
            <p className="mt-2 font-display text-2xl leading-tight font-semibold uppercase">{event.title}</p>
            <p className="mt-1 text-sm text-muted">{formatDateTime(event.date)}</p>
            <div className="perforation-h my-4" />
            <p className="text-sm">{tickets.map((t) => t.seatLabel).join(' · ')}</p>
          </div>
        </div>
      </div>
      <h1 className="text-4xl font-semibold">Оплату прийнято</h1>
      <p className="text-muted">
        Квитки вже у вашому кабінеті. Номер платежу {order.paymentRef}
        {order.giftAmount > 0 && <>, з сертифіката списано {formatPrice(order.giftAmount)}</>}. Покажіть QR-код на вході — друкувати не потрібно.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button to="/my/tickets" arrow>Відкрити мої квитки</Button>
        <Button variant="outline" to="/">Повернутися до афіші</Button>
      </div>
    </div>
  );
}
