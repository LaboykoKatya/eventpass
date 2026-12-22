import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../utils/format';
import Star from './Star';

export function Wordmark({ className = 'text-lg' }) {
  return <span className={`font-wide font-extrabold tracking-[0.06em] uppercase ${className}`}>EventPass</span>;
}

// Напис на всю ширину блоку: SVG розтягує текст точно під ширину, тож він не вилазить за край на жодному екрані
export function WordmarkFill({ className = '', color = 'currentColor' }) {
  return (
    <svg viewBox="0 0 1000 128" className={`block w-full ${className}`} role="img" aria-label="EventPass">
      <text x="0" y="118" textLength="1000" lengthAdjust="spacingAndGlyphs" fill={color}
        style={{ fontFamily: 'Unbounded, sans-serif', fontWeight: 800, fontSize: 150 }}>EVENTPASS</text>
    </svg>
  );
}

export default function Layout() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const links = [
    { to: '/', label: 'Афіша', show: true, end: true },
    { to: '/gifts', label: 'Сертифікати', show: true },
    { to: '/my/tickets', label: 'Мої квитки', show: Boolean(user) },
    { to: '/benefits', label: 'Пільги', show: user?.role === 'buyer' },
    { to: '/organizer', label: 'Організатору', show: hasRole('organizer') },
    { to: '/scanner', label: 'Сканер', show: hasRole('controller', 'organizer') },
    { to: '/admin', label: 'Адміністрування', show: user?.role === 'admin' },
  ].filter((l) => l.show);

  // Активний пункт меню — світла «пігулка» всередині скляного меню
  const navCls = ({ isActive }) =>
    `rounded-full px-3.5 py-2 text-[11px] whitespace-nowrap font-semibold tracking-[0.14em] uppercase transition-all duration-300 ${isActive ? 'bg-white/15 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.2)]' : 'text-ink-soft hover:bg-white/[0.06] hover:text-ink'}`;
  const doLogout = () => { logout(); navigate('/'); };

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Плаваюче скляне меню */}
      <header className="sticky top-3 z-40 px-3">
        <div className="glass-strong mx-auto flex h-14 max-w-6xl items-center gap-6 rounded-full pr-2 pl-5">
          <Link to="/" className="group flex items-center gap-2" aria-label="EventPass — на головну">
            <Star className="size-4 transition-transform duration-700 group-hover:rotate-180" color="var(--color-accent)" />
            <Wordmark />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Головне меню">
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={navCls}>{l.label}</NavLink>)}
          </nav>
          <div className="ml-auto hidden items-center gap-4 lg:flex">
            {user ? (
              <>
                <span className="text-right leading-tight">
                  <span className="block text-sm font-semibold">{user.name}</span>
                  <span className="block text-[11px] tracking-[0.12em] text-muted uppercase">{ROLE_LABELS[user.role]}</span>
                </span>
                <button className="rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase ring-1 ring-white/15 hover:bg-white/10 hover:text-ink" onClick={doLogout}>Вийти</button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-[11px] font-semibold tracking-[0.14em] uppercase hover:text-accent">Увійти</Link>
                <Link to="/register" className="rounded-full bg-ink px-5 py-2.5 text-[11px] font-semibold tracking-[0.14em] text-paper uppercase shadow-[0_0_24px_-4px_rgba(255,255,255,.5)] transition-colors hover:bg-white">Реєстрація</Link>
              </>
            )}
          </div>
          <button className="ml-auto flex items-center gap-2 rounded-full px-3 py-2 text-[12px] font-semibold tracking-[0.14em] uppercase lg:hidden"
            onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d={open ? 'M6 6l12 12M18 6L6 18' : 'M3 9h18M3 15h18'} /></svg>
            Меню
          </button>
        </div>
        {open && (
          <nav className="glass-strong mx-auto mt-2 flex max-w-6xl flex-col gap-1 rounded-3xl p-3 lg:hidden" onClick={() => setOpen(false)}>
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={navCls}>{l.label}</NavLink>)}
            {user
              ? <button className="py-2 text-left text-[12px] font-semibold tracking-[0.14em] text-ink-soft uppercase" onClick={doLogout}>Вийти ({user.name})</button>
              : <><NavLink to="/login" className={navCls}>Увійти</NavLink><NavLink to="/register" className={navCls}>Реєстрація</NavLink></>}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <Outlet />
      </main>

      <footer className="mt-20 rounded-t-[40px] border-t border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent text-ink">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-12 pb-8 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="eyebrow eyebrow-light">Квитки на події по всій Україні</p>
            <p className="mt-3 max-w-sm text-ink-soft">Обирайте місце на схемі залу, оплачуйте за хвилину й проходьте на вході за QR-кодом.</p>
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <p className="eyebrow eyebrow-light mb-1">Покупцям</p>
            <Link to="/" className="text-ink-soft hover:text-ink">Афіша</Link>
            <Link to="/my/tickets" className="text-ink-soft hover:text-ink">Мої квитки</Link>
            <Link to="/gifts" className="text-ink-soft hover:text-ink">Подарункові сертифікати</Link>
            <Link to="/benefits" className="text-ink-soft hover:text-ink">Пільгові квитки</Link>
            <Link to="/refunds" className="text-ink-soft hover:text-ink">Умови повернення</Link>
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <p className="eyebrow eyebrow-light mb-1">Організаторам</p>
            <Link to="/register" className="text-ink-soft hover:text-ink">Продавати квитки</Link>
            <Link to="/organizer" className="text-ink-soft hover:text-ink">Кабінет організатора</Link>
          </div>
        </div>
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 overflow-hidden px-4">
          <WordmarkFill className="-mb-[1.5%] min-w-0 flex-1" color="rgb(244 240 232 / 0.1)" />
          <Star className="mb-6 size-10 shrink-0 animate-[spin_16s_linear_infinite] motion-reduce:animate-none" color="var(--color-accent)" />
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs text-muted">
            <span>EventPass — курсова робота з дисципліни «Веб-технології та веб-дизайн»</span>
            <span>Оплата в демонстраційному режимі, реальні кошти не списуються</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
