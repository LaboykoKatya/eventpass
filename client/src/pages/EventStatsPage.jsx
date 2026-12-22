import { useParams, Link } from 'react-router-dom';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useApi } from '../hooks/useApi';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import Button from '../components/Button';
import { Loader, ErrorState, PageHeader } from '../components/States';
import { FARE_LABELS, formatDateTime, formatPrice, percent } from '../utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const INK = '#9EC5FF';
const GRID = 'rgba(255, 255, 255, 0.08)';
const font = { family: 'Manrope, system-ui, sans-serif', size: 12 };

// Одна серія — легенда не потрібна, назву дає заголовок; тонкі стовпці, тиха сітка, підказки при наведенні
const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { displayColors: false, titleFont: font, bodyFont: font } },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#8D96AD', font, maxRotation: 0, autoSkipPadding: 12 } },
    y: { beginAtZero: true, grid: { color: GRID }, border: { display: false }, ticks: { color: '#8D96AD', font, precision: 0 } },
  },
};

export default function EventStatsPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi(`/events/${id}/stats`, { query: { days: 30 } });
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const { event, stats } = data;

  const days = stats.salesByDay;
  const salesChart = {
    labels: days.map((d) => new Date(d.date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })),
    datasets: [{
      data: days.map((d) => d.count), backgroundColor: INK, hoverBackgroundColor: '#F0C27B',
      borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: 'bottom', maxBarThickness: 18,
    }],
  };
  const salesOptions = {
    ...baseOptions,
    plugins: { ...baseOptions.plugins, tooltip: { ...baseOptions.plugins.tooltip, callbacks: {
      label: (ctx) => `${ctx.raw} квитків · ${formatPrice(days[ctx.dataIndex].revenue)}`,
    } } },
  };

  const sectorChart = {
    labels: stats.bySector.map((s) => s.name),
    datasets: [{
      data: stats.bySector.map((s) => Math.round(s.occupancy * 100)),
      backgroundColor: INK, hoverBackgroundColor: '#F0C27B',
      borderRadius: { topRight: 4, bottomRight: 4 }, borderSkipped: 'left', maxBarThickness: 22,
    }],
  };
  const sectorOptions = {
    ...baseOptions,
    indexAxis: 'y',
    scales: {
      x: { ...baseOptions.scales.y, max: 100, ticks: { ...baseOptions.scales.y.ticks, callback: (v) => `${v} %` } },
      y: { grid: { display: false }, border: { display: false }, ticks: { color: '#EEF1F8', font: { ...font, weight: 600 } } },
    },
    plugins: { ...baseOptions.plugins, tooltip: { ...baseOptions.plugins.tooltip, callbacks: {
      label: (ctx) => { const s = stats.bySector[ctx.dataIndex]; return `${ctx.raw} % · продано ${s.sold} з ${s.capacity}`; },
    } } },
  };

  return (
    <div>
      <Link to="/organizer" className="mb-4 inline-block text-sm text-muted hover:text-ink">← Усі події</Link>
      <PageHeader title={event.title} subtitle={`${formatDateTime(event.date)} · ${event.venueName}, ${event.city}`}
        actions={<><Button variant="outline" to={`/events/${id}`}>Сторінка події</Button><Button variant="outline" to={`/organizer/events/${id}/edit`}>Редагувати</Button></>} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard accent label="Виручка" value={formatPrice(stats.revenue)} />
        <StatCard label="Продано" value={`${stats.sold} / ${stats.capacity}`} hint={`повернено ${stats.refunded}`} />
        <StatCard label="Заповненість" value={percent(stats.occupancy)} />
        <StatCard label="Середня ціна" value={formatPrice(stats.averagePrice)} />
        <StatCard label="Пройшли на вході" value={percent(stats.attendance)} hint={`${stats.used} осіб`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className="glass min-w-0 rounded-3xl p-5">
          <h2 className="font-bold">Продажі квитків за останні 30 днів</h2>
          <p className="mb-3 text-sm text-muted">Кількість квитків за день; наведіть на стовпець, щоб побачити виручку</p>
          <div className="h-64"><Bar data={salesChart} options={salesOptions} aria-label="Стовпчикова діаграма продажів по днях" role="img" /></div>
        </section>
        <section className="glass min-w-0 rounded-3xl p-5">
          <h2 className="font-bold">Заповненість секторів</h2>
          <p className="mb-3 text-sm text-muted">Частка проданих місць у кожному секторі</p>
          <div className="h-64"><Bar data={sectorChart} options={sectorOptions} aria-label="Діаграма заповненості секторів" role="img" /></div>
        </section>
      </div>

      <section className="mt-6">
        <h2 className="mb-1 font-bold">Квитки за тарифами</h2>
        <p className="mb-3 text-sm text-muted">
          Знижки за пільгами: {formatPrice(stats.discountTotal || 0)}. Сплачено подарунковими сертифікатами: {formatPrice(stats.giftPaid || 0)}.
        </p>
        <DataTable rowKey="fare" rows={Object.entries(FARE_LABELS).map(([fare, label]) => ({ fare, label, count: stats.byFare?.[fare] || 0 }))}
          columns={[
            { key: 'label', label: 'Тариф' },
            { key: 'count', label: 'Продано', align: 'right' },
            { key: 'share', label: 'Частка', align: 'right', render: (r) => percent(stats.sold ? r.count / stats.sold : 0), sortValue: (r) => r.count },
          ]} />
      </section>

      <section className="mt-6">
        <h2 className="mb-3 font-bold">Продажі за секторами</h2>
        <DataTable rows={stats.bySector} columns={[
          { key: 'name', label: 'Сектор', render: (s) => <span className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />{s.name}</span> },
          { key: 'sold', label: 'Продано', align: 'right' },
          { key: 'capacity', label: 'Місткість', align: 'right' },
          { key: 'occupancy', label: 'Заповненість', align: 'right', render: (s) => percent(s.occupancy) },
          { key: 'revenue', label: 'Виручка', align: 'right', render: (s) => formatPrice(s.revenue) },
        ]} />
      </section>
    </div>
  );
}
