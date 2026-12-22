import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import EventCard from '../components/EventCard';
import Star from '../components/Star';
import Field from '../components/Field';
import Button from '../components/Button';
import StageHero from '../components/StageHero';
import GiftCardVisual from '../components/GiftCardVisual';
import { Loader, ErrorState, EmptyState } from '../components/States';
import { LiveTicker, CountUp } from '../components/Live';
import { Reveal, Marquee } from '../components/Motion';
import { CATEGORY_LABELS, plural } from '../utils/format';

const FILTER_KEYS = ['q', 'city', 'category', 'from', 'to', 'maxPrice', 'sort'];

export default function HomePage() {
  const { user, hasRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const query = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));
  const [search, setSearch] = useState(query.q);
  const listRef = useRef(null);

  const meta = useApi('/events/meta');
  const stats = useApi('/events/stats/public');
  const list = useApi('/events', { query });
  const rec = useApi(`/events/recommended?limit=3&u=${user?.id || ''}`);

  // Пошук запускається через 300 мс після останнього натискання клавіші
  useEffect(() => {
    const t = setTimeout(() => { if (search !== query.q) update('q', search); }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  }

  const showResults = () => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const hasFilters = FILTER_KEYS.some((k) => k !== 'sort' && query[k]);
  const events = list.data?.events || [];
  const featured = rec.data?.events || [];
  const s = stats.data;

  return (
    <div className="flex flex-col gap-16">
      {/* ---------- Перший екран: сцена з прожекторами ---------- */}
      <StageHero>
        <div className="flex min-h-[min(86vh,760px)] flex-col justify-between gap-8 p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="glass max-w-full rounded-full px-4 py-2.5 sm:max-w-[60%]"><LiveTicker className="" /></div>
            <p className="eyebrow eyebrow-light hidden md:block">Концерти · театр · стендап · конференції</p>
          </div>

          <div className="mx-auto mt-[14vh] flex max-w-xl flex-col items-center gap-5 text-center sm:mt-[18vh]">
            <p className="text-lg text-ink-soft sm:text-xl">Оберіть місце в залі ще до того, як вийдете з дому. Квиток з QR-кодом — одразу після оплати.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" arrow onClick={showResults}>Дивитися афішу</Button>
              <Button size="lg" variant="dark" to="/gifts">Подарувати сертифікат</Button>
            </div>
          </div>

          <div className="grid items-end gap-4 md:grid-cols-[1fr_auto_1.15fr]">
            <nav aria-label="Категорії" className="glass rounded-[28px] p-5">
              <p className="eyebrow eyebrow-light mb-3">Жанри</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <button key={k} onClick={() => { update('category', k); showResults(); }}
                    className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-[12px] font-semibold tracking-[0.1em] uppercase ring-1 ring-white/10 transition-all hover:bg-white/15 hover:ring-white/30">
                    {v}
                  </button>
                ))}
              </div>
            </nav>
            <button type="button" onClick={showResults} aria-label="Прокрутити до афіші"
              className="mx-auto hidden size-14 place-items-center rounded-full border border-white/20 bg-white/5 backdrop-blur transition-all hover:bg-white/15 md:grid">
              <svg viewBox="0 0 24 24" className="size-5 animate-bounce motion-reduce:animate-none" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M12 4v16m0 0l-6-6m6 6l6-6" /></svg>
            </button>
            <form role="search" className="glass-strong flex flex-col gap-2 rounded-[28px] p-5"
              onSubmit={(e) => { e.preventDefault(); update('q', search); showResults(); }}>
              <label className="eyebrow eyebrow-light" htmlFor="q">Знайти подію</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input id="q" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Назва, виконавець або майданчик"
                  className="h-11 min-w-0 shrink-0 rounded-full border border-white/15 sm:flex-1 bg-white/5 px-4 text-[15px] outline-none placeholder:text-muted focus:border-white/50" />
                <label className="sr-only" htmlFor="city">Місто</label>
                <select id="city" value={query.city} onChange={(e) => update('city', e.target.value)}
                  className="h-11 rounded-full border border-white/15 bg-white/5 px-4 text-[15px] outline-none focus:border-white/50">
                  <option value="">Усі міста</option>
                  {meta.data?.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </form>
          </div>
        </div>
      </StageHero>

      <Marquee items={['Концерти', 'Театр', 'Стендап', 'Конференції', 'Фестивалі', 'Дітям']} className="-mx-4 -my-6 text-ink/80" />

      {/* ---------- Про сервіс ---------- */}
      <Reveal as="section" className="grid gap-8 md:grid-cols-[1fr_1.4fr]" aria-labelledby="about-title">
        <div>
          <p className="eyebrow">Про сервіс</p>
          <h2 id="about-title" className="text-glow-fade mt-3 text-5xl font-semibold sm:text-6xl">Сцена ближче,<br />ніж здається.</h2>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {[
            ['Оберіть місце', 'Інтерактивна схема залу показує, які місця вільні просто зараз.'],
            ['Оплатіть за хвилину', 'Пільги для студентів, пенсіонерів і військових, оплата сертифікатом.'],
            ['Пройдіть за QR-кодом', 'Квиток одразу у вашому кабінеті. Друкувати не потрібно.'],
          ].map(([t, d], i) => (
            <li key={t} className="glass group relative flex flex-col gap-2 overflow-hidden rounded-[28px] p-6 transition-all duration-500 hover:-translate-y-1 hover:border-gold/40">
              <span className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-gold/0 blur-3xl transition-colors duration-700 group-hover:bg-gold/25" aria-hidden />
              <span className="font-display text-sm text-gold">{String(i + 1).padStart(2, '0')}</span>
              <span className="font-display text-xl font-semibold uppercase">{t}</span>
              <span className="text-sm text-ink-soft">{d}</span>
            </li>
          ))}
        </ol>
      </Reveal>

      {/* ---------- Цифри ---------- */}
      {s && (
        <Reveal as="section" className="glass relative grid gap-8 overflow-hidden rounded-[40px] px-6 py-10 sm:px-10 md:grid-cols-[1.2fr_repeat(3,1fr)] md:gap-0" aria-label="EventPass у цифрах">
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-2/3 rounded-full bg-gold/20 blur-3xl" aria-hidden />
          <h2 className="relative text-3xl font-semibold sm:text-4xl">Цифри, що<br />говорять<br />самі.</h2>
          {[
            [s.events, plural(s.events, 'подія', 'події', 'подій') + ' в продажу'],
            [s.ticketsSold, 'квитків продано'],
            [s.cities, plural(s.cities, 'місто', 'міста', 'міст') + ' України'],
          ].map(([n, l]) => (
            <div key={l} className="relative md:border-l md:border-white/15 md:pl-8">
              <p className="font-display text-6xl font-semibold text-gold drop-shadow-[0_0_24px_rgba(240,194,123,.45)]"><CountUp value={n} /></p>
              <p className="mt-2 text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">{l}</p>
            </div>
          ))}
        </Reveal>
      )}

      {/* ---------- Популярне / рекомендації ---------- */}
      {featured.length >= 3 && !hasFilters && (
        <section aria-labelledby="rec-title">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">{rec.data.personalized ? 'Підібрано для вас' : 'Популярне зараз'}</p>
              <h2 id="rec-title" className="mt-2 text-4xl font-semibold">{rec.data.personalized ? 'Вам може сподобатися' : 'Квитки розлітаються'}</h2>
            </div>
            <p className="max-w-xs text-sm text-muted">
              {rec.data.personalized ? 'За вашими попередніми покупками: улюблені жанри й міста.' : 'Події, на які зараз найактивніше купують квитки.'}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-[1.5fr_1fr] md:grid-rows-2">
            <Reveal className="flex md:row-span-2 [&>a]:flex-1"><EventCard event={featured[0]} size="lg" index={1} /></Reveal>
            <Reveal delay={120} className="flex [&>a]:flex-1"><EventCard event={featured[1]} index={2} /></Reveal>
            <Reveal delay={240} className="flex [&>a]:flex-1"><EventCard event={featured[2]} index={3} /></Reveal>
          </div>
        </section>
      )}

      {/* ---------- Афіша ---------- */}
      <section aria-labelledby="all-title" ref={listRef} className="scroll-mt-24">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Афіша</p>
            <h2 id="all-title" className="mt-2 text-4xl font-semibold">Усі події</h2>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2" role="group" aria-label="Категорія">
            <Chip active={!query.category} onClick={() => update('category', '')}>Усі</Chip>
            {meta.data?.categories.map((c) => (
              <Chip key={c} active={query.category === c} onClick={() => update('category', c)}>{CATEGORY_LABELS[c]}</Chip>
            ))}
          </div>
        </div>

        {meta.data?.days && (
          <DayStrip days={meta.data.days} selected={query.from && query.from === query.to ? query.from : ''}
            onSelect={(d) => {
              const next = new URLSearchParams(params);
              if (d) { next.set('from', d); next.set('to', d); } else { next.delete('from'); next.delete('to'); }
              setParams(next, { replace: true });
            }} />
        )}

        <div className="glass mb-6 grid grid-cols-2 gap-x-4 gap-y-3 rounded-[28px] p-4 md:grid-cols-5">
          <Field label="Від дати" type="date" value={query.from} onChange={(e) => update('from', e.target.value)} />
          <Field label="До дати" type="date" value={query.to} onChange={(e) => update('to', e.target.value)} />
          <Field label="Ціна до, грн" type="number" min="0" step="50" value={query.maxPrice} onChange={(e) => update('maxPrice', e.target.value)} />
          <Field label="Сортування" as="select" value={query.sort || 'date'} onChange={(e) => update('sort', e.target.value)}>
            <option value="date">Найближчі</option>
            <option value="price">Найдешевші</option>
            <option value="popular">Найпопулярніші</option>
          </Field>
          <div className="col-span-2 flex items-end md:col-span-1">
            <Button variant="outline" className="w-full" disabled={!hasFilters} onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>
              Скинути фільтри
            </Button>
          </div>
        </div>

        {list.loading ? <Loader /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : events.length === 0 ? (
          <EmptyState title="Нічого не знайдено" text="Спробуйте інше місто, ширший діапазон дат або скиньте фільтри." />
        ) : (
          <>
            <p className="mb-3 text-[12px] font-semibold tracking-[0.12em] text-muted uppercase" aria-live="polite">
              Знайдено {events.length} {plural(events.length, 'подію', 'події', 'подій')}
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((e, i) => (
                <Reveal key={e.id} delay={(i % 3) * 90} className="flex [&>a]:flex-1"><EventCard event={e} /></Reveal>
              ))}
            </div>
          </>
        )}
      </section>

      {/* ---------- Подарункові сертифікати ---------- */}
      <Reveal as="section" className="glass relative grid items-center gap-10 overflow-hidden rounded-[40px] p-6 sm:p-10 md:grid-cols-[1fr_1fr]" aria-labelledby="gift-title">
        <div className="pointer-events-none absolute -top-24 -left-20 size-80 rounded-full bg-ice/20 blur-3xl" aria-hidden />
        <div className="relative">
          <p className="eyebrow">Подарунок</p>
          <h2 id="gift-title" className="mt-3 text-5xl font-semibold sm:text-6xl">Подаруйте<br />вечір.</h2>
          <p className="mt-4 max-w-md text-ink-soft">Сертифікат на будь-яку суму від 200 грн. Отримувач сам обере концерт чи виставу, а залишок збережеться на наступні покупки.</p>
          <div className="mt-6"><Button to="/gifts" arrow>Обрати сертифікат</Button></div>
        </div>
        <div className="relative mx-auto w-full max-w-md">
          <GiftCardVisual card={{ amount: 1000, design: 'aurora', recipientName: 'Олени', message: 'Обирай будь-який концерт' }} tilt />
        </div>
      </Reveal>

      {/* ---------- Організаторам ---------- */}
      <Reveal as="section" className="grid items-center gap-8 pt-4 md:grid-cols-[1.3fr_1fr]" aria-labelledby="cta-title">
        <div>
          <p className="eyebrow">Організаторам</p>
          <h2 id="cta-title" className="text-glow-fade mt-3 text-5xl font-semibold sm:text-6xl">Від ідеї<br />до аншлагу.</h2>
          <span className="mt-6 block h-px w-12 bg-gold" aria-hidden />
          <div className="mt-6">
            {hasRole('organizer')
              ? <Button to="/organizer/events/new" arrow>Створити подію</Button>
              : <Button to="/register" arrow>Почати продаж квитків</Button>}
          </div>
        </div>
        <div className="flex items-start gap-6">
          <Star className="mt-1 size-12 shrink-0 animate-[spin_14s_linear_infinite] text-gold drop-shadow-[0_0_18px_rgba(240,194,123,.7)] motion-reduce:animate-none" />
          <ul className="flex flex-col gap-3 text-[13px] font-semibold tracking-[0.12em] uppercase">
            <li>Конструктор схеми залу</li>
            <li>Динамічні ціни</li>
            <li>Статистика продажів</li>
            <li>Сканер квитків на вході</li>
            <li className="text-muted normal-case tracking-normal font-normal">
              Подія з’являється в афіші після перевірки адміністратором. <Link to="/refunds" className="underline">Умови повернення</Link>
            </li>
          </ul>
        </div>
      </Reveal>
    </div>
  );
}

// Найближчі дні, у які є події (на місяць уперед, дані з сервера).
// Список будується від сьогоднішньої дати, тож щодня оновлюється сам. Клацання — фільтр афіші за днем.
function DayStrip({ days, selected, onSelect }) {
  const today = new Date().toLocaleDateString('sv-SE'); // РРРР-ММ-ДД
  const tomorrow = new Date(Date.now() + 86400e3).toLocaleDateString('sv-SE');
  const list = Object.entries(days)
    .filter(([key]) => key >= today)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, count]) => ({ key, count, d: new Date(`${key}T12:00:00`) }));
  if (list.length === 0) return null;

  return (
    <div className="mb-5 flex items-stretch gap-2 overflow-x-auto px-1.5 pt-2 pb-2" role="group" aria-label="Найближчі дні з подіями">
      <button type="button" aria-pressed={!selected} onClick={() => onSelect('')}
        className={`flex shrink-0 items-center rounded-2xl px-4 text-[12px] font-semibold tracking-[0.12em] uppercase transition-colors ${!selected ? 'bg-ink text-paper' : 'glass hover:border-white/40'}`}>
        Усі дати
      </button>
      {list.map(({ key, d, count }) => {
        const active = selected === key;
        const weekend = d.getDay() === 0 || d.getDay() === 6;
        const top = key === today ? 'Сьогодні' : key === tomorrow ? 'Завтра' : d.toLocaleDateString('uk-UA', { weekday: 'short' });
        return (
          <button key={key} type="button" aria-pressed={active} onClick={() => onSelect(active ? '' : key)}
            aria-label={`${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}: ${count} ${plural(count, 'подія', 'події', 'подій')}`}
            className={`relative flex w-[76px] shrink-0 flex-col items-center gap-0.5 rounded-2xl py-2.5 transition-all duration-300 hover:-translate-y-0.5 ${active ? 'bg-accent text-paper shadow-[0_0_30px_-4px_rgba(240,194,123,.7)]' : 'glass hover:border-white/40'}`}>
            <span className={`text-[10px] font-semibold tracking-[0.1em] uppercase ${active ? 'text-paper/70' : weekend ? 'text-gold' : 'text-muted'}`}>{top}</span>
            <span className="font-display text-2xl leading-none font-semibold">{d.getDate()}</span>
            <span className={`text-[10px] font-semibold tracking-[0.1em] uppercase ${active ? 'text-paper/70' : 'text-muted'}`}>
              {d.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '')}
            </span>
            {count > 1 && (
              <span className={`absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full text-[10px] font-bold ${active ? 'bg-paper text-ink' : 'bg-accent text-paper'}`}>{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Chip({ active, children, ...props }) {
  return (
    <button type="button" aria-pressed={active}
      className={`relative py-1 text-[12px] font-semibold tracking-[0.14em] uppercase transition-colors ${active ? 'text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent after:shadow-[0_0_10px_rgba(240,194,123,.9)]' : 'text-muted hover:text-ink'}`}
      {...props}>{children}</button>
  );
}
