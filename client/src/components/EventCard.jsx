import { Link } from 'react-router-dom';
import Poster from './Poster';
import { CATEGORY_LABELS, formatPrice, formatTime } from '../utils/format';

// Картка події: постер зі скульптурою, дата великими цифрами, коло зі стрілкою.
// Використовується в афіші, у блоці «Популярне», у рекомендаціях і в «схожих подіях».
// size="lg" — велика картка для редакційної сітки на головній.
export default function EventCard({ event, size = 'md', index }) {
  const d = new Date(event.date);
  const soldOut = event.available <= 0;
  const hot = !soldOut && event.occupancy >= 0.75;
  const big = size === 'lg';
  const month = d.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '');

  return (
    <Link to={`/events/${event.id}`} className="glass group flex flex-col overflow-hidden rounded-[28px] transition-all duration-500 ease-out hover:-translate-y-1.5 hover:border-ice/40 hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,.9),0_0_50px_-12px_rgba(158,197,255,.35)]">
      <div className={`relative ${big ? 'aspect-[16/10] md:aspect-auto md:min-h-80 md:flex-1' : 'aspect-[16/10]'}`}>
        <Poster event={event} label={false} className="absolute inset-0" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/45 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4 text-white">
          <div className="leading-none">
            <span className={`block font-display font-semibold ${big ? 'text-5xl' : 'text-4xl'}`}>{String(d.getDate()).padStart(2, '0')}</span>
            <span className="mt-1 block text-[11px] font-semibold tracking-[0.14em] uppercase">{month} · {formatTime(d)}</span>
          </div>
          <span className="grid size-10 place-items-center rounded-full border border-white/60 backdrop-blur-sm transition-all duration-500 group-hover:rotate-[-45deg] group-hover:border-white group-hover:bg-white group-hover:text-ink" aria-hidden>→</span>
        </div>
        {/* Заповненість залу: тонка шкала по нижньому краю постера */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30" role="meter" aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={Math.round(event.occupancy * 100)} aria-label={`Заповнено ${Math.round(event.occupancy * 100)} %`}>
          <div className={`h-full ${hot ? 'bg-accent shadow-[0_0_10px_rgba(240,194,123,.9)]' : 'bg-white/70'}`} style={{ width: `${Math.round(event.occupancy * 100)}%` }} />
        </div>
        {index !== undefined && (
          <span className="absolute bottom-3 left-4 font-display text-sm text-white/70">{String(index).padStart(2, '0')}</span>
        )}
      </div>
      <div className={`flex flex-col gap-1.5 ${big ? 'p-5' : 'p-4'}`}>
        <span className="eyebrow">{CATEGORY_LABELS[event.category]}</span>
        <h3 className={`line-clamp-2 font-semibold ${big ? 'text-3xl' : 'text-xl'}`}>{event.title}</h3>
        <p className="truncate text-sm text-muted">{event.venueName}, {event.city}</p>
        <p className="mt-1 flex items-baseline gap-3 text-sm">
          {soldOut ? <span className="font-semibold text-danger">Квитки розпродано</span>
            : <span>від <b className="font-display text-lg font-semibold text-gold">{formatPrice(event.minPrice)}</b></span>}
          {hot ? <span className="text-[11px] font-semibold tracking-[0.1em] text-gold uppercase">Залишилось мало</span>
            : !soldOut && <span className="text-[11px] text-muted">заповнено {Math.round(event.occupancy * 100)} %</span>}
        </p>
      </div>
    </Link>
  );
}
