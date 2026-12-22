import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import GiftCardVisual, { GIFT_DESIGN_LABELS } from '../components/GiftCardVisual';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Field from '../components/Field';
import { Reveal } from '../components/Motion';
import { PageHeader, EmptyState } from '../components/States';
import { formatDate, formatPrice } from '../utils/format';

const PRESETS = [500, 1000, 2000, 3000];

export default function GiftCardsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ amount: 1000, custom: '', recipientName: '', message: '', design: 'stage' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [bought, setBought] = useState(null);
  const mine = useApi(user ? '/giftcards/my' : null);

  const amount = form.custom ? Number(form.custom) : form.amount;
  const preview = { amount, recipientName: form.recipientName, message: form.message, design: form.design };

  async function buy(e) {
    e.preventDefault();
    if (!user) { navigate('/login', { state: { from: '/gifts' } }); return; }
    setBusy(true);
    setError(null);
    try {
      await new Promise((r) => setTimeout(r, 900)); // імітація оплати
      const { giftCard } = await api('/giftcards', {
        method: 'POST',
        body: { amount, recipientName: form.recipientName, message: form.message, design: form.design },
      });
      setBought(giftCard);
      mine.reload();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-14">
      <PageHeader eyebrow="Подарунок" title="Подаруйте вечір, який запам'ятається"
        subtitle="Сертифікатом можна сплатити будь-які квитки на EventPass — повністю або частково. Залишок зберігається на наступні покупки." />

      {bought ? (
        <Purchased card={bought} onMore={() => setBought(null)} />
      ) : (
        <section className="grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
          <form onSubmit={buy} className="glass order-2 flex flex-col gap-6 rounded-[32px] p-6 sm:p-8 lg:order-1">
            <fieldset>
              <legend className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">Номінал</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PRESETS.map((p) => (
                  <button key={p} type="button" aria-pressed={!form.custom && form.amount === p}
                    onClick={() => setForm({ ...form, amount: p, custom: '' })}
                    className={`h-11 rounded-full px-3 font-display text-lg font-semibold transition-all ${!form.custom && form.amount === p ? 'bg-ink text-paper shadow-[0_0_24px_rgba(255,255,255,.25)]' : 'bg-white/5 ring-1 ring-line hover:ring-ink/60'}`}>
                    {formatPrice(p)}
                  </button>
                ))}
              </div>
              <Field className="mt-3" label="Або своя сума, грн" type="number" min="200" max="10000" step="50" placeholder="від 200 до 10 000"
                value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value })} />
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Кому" placeholder="Ім'я отримувача" maxLength={60} value={form.recipientName}
                onChange={(e) => setForm({ ...form, recipientName: e.target.value })} />
              <Field label="Дизайн" as="select" value={form.design} onChange={(e) => setForm({ ...form, design: e.target.value })}>
                {Object.entries(GIFT_DESIGN_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Field>
            </div>
            <Field label="Побажання" as="textarea" maxLength={200} placeholder="Наприклад: З днем народження! Обирай будь-який концерт"
              hint={`${form.message.length} / 200`} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />

            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p className="text-sm text-muted">Демо-оплата, кошти не списуються. Діє 12 місяців.</p>
              <Button type="submit" size="lg" loading={busy} arrow disabled={!(amount >= 200)}>
                {user ? `Купити за ${formatPrice(amount || 0)}` : 'Увійти й купити'}
              </Button>
            </div>
          </form>

          <div className="order-1 flex flex-col gap-4 lg:sticky lg:top-28 lg:order-2">
            <GiftCardVisual card={preview} tilt />
            <p className="text-center text-sm text-muted">Наведіть курсор на картку — так вона виглядатиме для отримувача</p>
          </div>
        </section>
      )}

      <Reveal as="section" className="grid gap-3 sm:grid-cols-3" aria-label="Як це працює">
        {[
          ['Оберіть суму', 'Від 200 до 10 000 грн, додайте ім\'я та побажання.'],
          ['Передайте код', 'Код EP-XXXX-XXXX — сертифікат можна переслати в месенджері.'],
          ['Сплатіть квитки', 'Введіть код під час оформлення замовлення. Залишок збережеться.'],
        ].map(([t, d], i) => (
          <div key={t} className="glass rounded-3xl p-6">
            <span className="font-display text-sm text-gold">{String(i + 1).padStart(2, '0')}</span>
            <p className="mt-2 font-display text-xl font-semibold uppercase">{t}</p>
            <p className="mt-1 text-sm text-ink-soft">{d}</p>
          </div>
        ))}
      </Reveal>

      <BalanceCheck />

      {user && (
        <section aria-labelledby="mine-title">
          <p className="eyebrow">Особистий кабінет</p>
          <h2 id="mine-title" className="mt-2 mb-5 text-4xl font-semibold">Мої сертифікати</h2>
          {mine.data?.giftCards.length ? (
            <div className="grid gap-6 md:grid-cols-2">
              {mine.data.giftCards.map((c, i) => <Reveal key={c.id} delay={(i % 2) * 100}><MyCard card={c} /></Reveal>)}
            </div>
          ) : (
            <EmptyState title="Сертифікатів поки немає" text="Куплені сертифікати з'являться тут разом із залишком та історією використання." />
          )}
        </section>
      )}
    </div>
  );
}

function Purchased({ card, onMore }) {
  const [copied, setCopied] = useState(false);
  const text = `Тобі подарунковий сертифікат EventPass на ${formatPrice(card.amount)}! Код: ${card.code}. Обирай подію на сайті EventPass і введи код під час оплати.`;
  async function copy() {
    try { await navigator.clipboard.writeText(card.code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ }
  }
  async function share() {
    if (navigator.share) { try { await navigator.share({ title: 'Подарунковий сертифікат EventPass', text }); } catch { /* скасовано */ } }
    else { await navigator.clipboard.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  }
  return (
    <section className="grid items-center gap-10 lg:grid-cols-2">
      <div className="pop-in"><GiftCardVisual card={card} tilt /></div>
      <div className="flex flex-col gap-4">
        <Badge tone="ok">Оплачено</Badge>
        <h2 className="text-4xl font-semibold">Сертифікат готовий</h2>
        <p className="text-ink-soft">Передайте код отримувачу. Ним можна сплатити квитки повністю або частково, а залишок збережеться до {formatDate(card.expiresAt, { year: 'numeric' })}.</p>
        <div className="glass flex items-center justify-between gap-3 rounded-full py-2 pr-2 pl-6">
          <span className="font-display text-2xl tracking-[0.14em]">{card.code}</span>
          <Button size="sm" variant="dark" onClick={copy}>{copied ? 'Скопійовано' : 'Копіювати'}</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={share} arrow>Надіслати отримувачу</Button>
          <Button variant="outline" onClick={onMore}>Купити ще один</Button>
        </div>
      </div>
    </section>
  );
}

function BalanceCheck() {
  const { user } = useAuth();
  const [code, setCode] = useState('');
  const [res, setRes] = useState(null);
  const [err, setErr] = useState(null);
  async function check(e) {
    e.preventDefault();
    setErr(null); setRes(null);
    try { setRes((await api(`/giftcards/check/${encodeURIComponent(code.trim())}`)).giftCard); } catch (x) { setErr(x.message); }
  }
  return (
    <Reveal as="section" className="glass flex flex-col items-start gap-4 rounded-[32px] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <h2 className="text-2xl font-semibold">Перевірити залишок</h2>
        <p className="text-sm text-muted">{user ? 'Введіть код сертифіката, який вам подарували.' : <><Link to="/login" className="underline">Увійдіть</Link>, щоб перевірити залишок.</>}</p>
      </div>
      <form onSubmit={check} className="flex w-full flex-col gap-2 sm:w-auto">
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="EP-XXXX-XXXX" aria-label="Код сертифіката" disabled={!user}
            className="h-11 min-w-0 flex-1 rounded-full border border-line bg-white/5 px-4 tracking-wider outline-none focus:border-ink sm:w-56" />
          <Button type="submit" variant="outline" disabled={!user || !code.trim()}>Перевірити</Button>
        </div>
        {res && <p className="text-sm" role="status">Залишок <b>{formatPrice(res.balance)}</b> з {formatPrice(res.amount)} · {res.status === 'expired' ? 'термін минув' : `діє до ${formatDate(res.expiresAt, { year: 'numeric' })}`}</p>}
        {err && <p className="text-sm text-danger" role="alert">{err}</p>}
      </form>
    </Reveal>
  );
}

const HISTORY = { purchase: 'Купівля', charge: 'Оплата', refund: 'Повернення' };

function MyCard({ card }) {
  const used = card.amount - card.balance;
  return (
    <div className="flex flex-col gap-4">
      <GiftCardVisual card={card} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">Залишок <b className="font-display text-lg">{formatPrice(card.balance)}</b> з {formatPrice(card.amount)}</p>
        <Badge status={card.status} />
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={card.amount} aria-valuenow={card.balance} aria-label="Залишок на сертифікаті">
        <div className="h-full rounded-full bg-gradient-to-r from-gold to-ice" style={{ width: `${Math.max(0, Math.min(100, (card.balance / card.amount) * 100))}%` }} />
      </div>
      {card.history?.length > 1 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Історія операцій ({card.history.length}){used > 0 ? ` · використано ${formatPrice(Math.max(0, used))}` : ''}</summary>
          <ul className="mt-2 divide-y divide-line">
            {card.history.map((h, i) => (
              <li key={i} className="flex justify-between gap-3 py-1.5">
                <span>{HISTORY[h.kind]}{h.note && h.kind !== 'purchase' ? ` · ${h.note}` : ''} <span className="text-muted">· {formatDate(h.at)}</span></span>
                <span className={`tabular-nums ${h.amount < 0 ? '' : 'text-ok'}`}>{h.amount > 0 ? '+' : '−'}{formatPrice(Math.abs(h.amount))}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
