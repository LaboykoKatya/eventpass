import Button from '../components/Button';
import { PageHeader } from '../components/States';

export function RefundsPage() {
  const rows = [
    ['7 днів і більше до події', '100 % вартості квитка'],
    ['Від 1 до 7 днів', '80 % вартості квитка'],
    ['Менше ніж за добу', 'Повернення неможливе'],
    ['Подію скасовано організатором', '100 %, автоматично'],
  ];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Умови повернення квитків" subtitle="Повернути квиток можна в розділі «Мої квитки»" />
      <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-line">
        <table className="w-full text-left">
          <thead className="bg-paper text-sm text-muted"><tr><th className="px-5 py-3">Коли повертаєте</th><th className="px-5 py-3">Сума повернення</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map(([a, b]) => <tr key={a}><td className="px-5 py-3">{a}</td><td className="px-5 py-3 font-semibold">{b}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4 text-muted">Після повернення QR-код квитка перестає діяти, а місце одразу повертається в продаж.</p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <p className="font-display text-6xl font-extrabold text-accent">404</p>
      <h1 className="text-2xl font-bold">Такої сторінки немає</h1>
      <p className="text-muted">Можливо, подію вже видалено або в адресі помилка.</p>
      <Button to="/">Перейти до афіші</Button>
    </div>
  );
}
