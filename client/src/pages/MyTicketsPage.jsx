import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import Poster from '../components/Poster';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Loader, ErrorState, EmptyState, PageHeader } from '../components/States';
import { formatDateTime, formatPrice, ticketsWord, FARE_LABELS } from '../utils/format';

export default function MyTicketsPage() {
  const { data, error, loading, reload } = useApi('/tickets/my');
  const [tab, setTab] = useState('upcoming');

  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const now = new Date();
  const upcoming = data.tickets.filter((t) => t.status === 'active' && new Date(t.event.date) > now);
  const past = data.tickets.filter((t) => !upcoming.includes(t));
  const list = tab === 'upcoming' ? upcoming : past;

  // Групування квитків за подією, щоб квитки одного замовлення були поруч
  const groups = new Map();
  for (const t of list) {
    if (!groups.has(t.event._id)) groups.set(t.event._id, { event: t.event, tickets: [] });
    groups.get(t.event._id).tickets.push(t);
  }

  return (
    <div>
      <PageHeader eyebrow="Особистий кабінет" title="Мої квитки" subtitle={`Активних: ${upcoming.length}`} />
      <div className="mb-6 glass inline-flex rounded-full p-1" role="tablist">
        {[['upcoming', 'Майбутні'], ['past', 'Минулі та повернені']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>{l}</button>
        ))}
      </div>

      {groups.size === 0 ? (
        <EmptyState title={tab === 'upcoming' ? 'Тут з’являться ваші квитки' : 'Історія порожня'}
          text="Оберіть подію в афіші та місце на схемі залу."
          action={tab === 'upcoming' && <Button to="/">Перейти до афіші</Button>} />
      ) : (
        <div className="flex flex-col gap-5">
          {[...groups.values()].map(({ event, tickets }) => (
            <section key={event._id} className="overflow-hidden rounded-2xl bg-card ring-1 ring-line">
              <div className="flex gap-4 p-4">
                <Poster event={event} label={false} className="hidden size-20 shrink-0 rounded-lg sm:block" />
                <div className="min-w-0">
                  <Link to={`/events/${event._id}`} className="font-display font-bold hover:underline">{event.title}</Link>
                  <p className="text-sm text-muted">{formatDateTime(event.date)} · {event.venueName}, {event.city}</p>
                  <p className="text-sm text-muted">{ticketsWord(tickets.length)}</p>
                </div>
              </div>
              <ul className="divide-y divide-line border-t border-line">
                {tickets.map((t) => (
                  <li key={t.id}>
                    <Link to={`/tickets/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
                      <span className="flex flex-wrap items-center gap-2 text-[15px]">{t.sectorName}, {t.seatLabel}{t.fare && t.fare !== 'full' && <Badge tone="ice">{FARE_LABELS[t.fare]}</Badge>}</span>
                      <span className="flex items-center gap-3">
                        <span className="text-sm tabular-nums text-muted">{formatPrice(t.price)}</span>
                        <Badge status={t.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
