import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import DataTable from '../components/DataTable';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Loader, ErrorState, EmptyState, PageHeader } from '../components/States';
import { formatDateTime, formatPrice, percent } from '../utils/format';

export default function OrganizerDashboard() {
  const { data, error, loading, reload } = useApi('/events/mine');
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { events, summary } = data;

  const columns = [
    {
      key: 'title', label: 'Подія',
      render: (e) => (
        <div className="min-w-56">
          <Link to={`/organizer/events/${e.id}/stats`} className="font-semibold hover:underline">{e.title}</Link>
          <p className="text-xs text-muted">{e.venueName}, {e.city}</p>
          {e.status === 'rejected' && e.rejectReason && <p className="mt-1 text-xs text-danger">Причина: {e.rejectReason}</p>}
        </div>
      ),
    },
    { key: 'date', label: 'Дата', render: (e) => <span className="whitespace-nowrap">{formatDateTime(e.date)}</span>, sortValue: (e) => new Date(e.date).getTime() },
    { key: 'status', label: 'Статус', render: (e) => <Badge status={e.status} /> },
    { key: 'sold', label: 'Продано', align: 'right', render: (e) => `${e.sold} / ${e.capacity}` },
    { key: 'occupancy', label: 'Заповненість', align: 'right', render: (e) => percent(e.occupancy) },
    { key: 'revenue', label: 'Виручка', align: 'right', render: (e) => formatPrice(e.revenue) },
    {
      key: 'actions', label: '', sortable: false,
      render: (e) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" to={`/organizer/events/${e.id}/stats`}>Статистика</Button>
          {e.status !== 'cancelled' && <Button size="sm" variant="outline" to={`/organizer/events/${e.id}/edit`}>Редагувати</Button>}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader eyebrow="Організатору" title="Кабінет організатора" subtitle="Ваші події, продажі та модерація"
        actions={<Button to="/organizer/events/new">Створити подію</Button>} />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard accent label="Виручка" value={formatPrice(summary.revenue)} hint="з урахуванням повернень" />
        <StatCard label="Продано квитків" value={summary.sold.toLocaleString('uk-UA')} />
        <StatCard label="Середня заповненість" value={percent(summary.occupancy)} />
        <StatCard label="Подій" value={summary.events} hint={`майбутніх ${summary.upcoming}, на модерації ${summary.pending}`} />
      </div>

      {events.length === 0 ? (
        <EmptyState title="Створіть першу подію" text="Додайте опис, дату й схему залу. Після перевірки адміністратором подія з’явиться в афіші."
          action={<Button to="/organizer/events/new">Створити подію</Button>} />
      ) : (
        <DataTable columns={columns} rows={events} />
      )}
    </div>
  );
}
