import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import Field from '../components/Field';
import Button from '../components/Button';
import SeatMap from '../components/SeatMap';
import Modal from '../components/Modal';
import PosterUpload from '../components/PosterUpload';
import { Loader, ErrorState, PageHeader } from '../components/States';
import { CATEGORY_LABELS, formatPrice, seatsWord } from '../utils/format';

// Кольори секторів перевірено на розрізненність, зокрема для людей з порушеннями кольоросприйняття.
// Бордовий не використовується: ним позначається місце, обране покупцем.
const COLORS = ['#22AC88', '#C4862B', '#4F8BEB', '#9B6EEA', '#E86262'];

// Шаблони залів, щоб не будувати схему з нуля
const TEMPLATES = {
  theatre: [
    { id: 'P', name: 'Партер', kind: 'seated', color: COLORS[0], basePrice: 500, rows: 10, seatsPerRow: 18, gaps: [] },
    { id: 'A', name: 'Амфітеатр', kind: 'seated', color: COLORS[1], basePrice: 350, rows: 4, seatsPerRow: 14, gaps: [] },
  ],
  concert: [
    { id: 'FAN', name: 'Фан-зона', kind: 'standing', color: COLORS[1], basePrice: 800, capacity: 200 },
    { id: 'P', name: 'Партер', kind: 'seated', color: COLORS[0], basePrice: 1000, rows: 8, seatsPerRow: 16, gaps: [] },
  ],
  standing: [{ id: 'GA', name: 'Загальний вхід', kind: 'standing', color: COLORS[2], basePrice: 600, capacity: 500 }],
};

const toLocalInput = (d) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
};

const empty = {
  title: '', description: '', category: 'concert', city: '', venueName: '', address: '',
  date: '', durationMin: 120, posterUrl: '', sectors: TEMPLATES.theatre,
  discounts: { student: 25, pensioner: 30, military: 50 },
};

const DISCOUNT_FIELDS = [
  ['student', 'Студентам', 'студентський квиток'],
  ['pensioner', 'Пенсіонерам', 'пенсійне посвідчення'],
  ['military', 'Військовим', 'військовий квиток або посвідчення УБД'],
];

export default function EventEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(id ? null : empty);
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [gapMode, setGapMode] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    if (!id) return;
    api(`/events/${id}`)
      .then(({ event }) => {
        setStatus(event.status);
        setForm({ ...empty, ...event, date: toLocalInput(event.date), sectors: event.sectors, discounts: { ...empty.discounts, ...event.discounts } });
      })
      .catch(setLoadError);
  }, [id]);

  if (loadError) return <ErrorState error={loadError} />;
  if (!form) return <Loader />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setSector = (i, patch) => setForm({ ...form, sectors: form.sectors.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const removeSector = (i) => setForm({ ...form, sectors: form.sectors.filter((_, j) => j !== i) });
  const addSector = (kind) => {
    const n = form.sectors.length;
    const base = { id: `S${n + 1}`, name: `Сектор ${n + 1}`, kind, color: COLORS[n % COLORS.length], basePrice: 500 };
    setForm({ ...form, sectors: [...form.sectors, kind === 'standing' ? { ...base, capacity: 100 } : { ...base, rows: 5, seatsPerRow: 12, gaps: [] }] });
  };

  // У режимі «проходи» клацання по місцю прибирає його зі схеми або повертає назад
  function toggleGap(seatKey, { sector, row, seat }) {
    if (!gapMode) return;
    const i = form.sectors.findIndex((s) => s.id === sector.id);
    const g = `${row}-${seat}`;
    const gaps = sector.gaps?.includes(g) ? sector.gaps.filter((x) => x !== g) : [...(sector.gaps || []), g];
    setSector(i, { gaps });
  }

  const capacity = form.sectors.reduce((s, x) => s + (x.kind === 'standing' ? Number(x.capacity) || 0 : (x.rows * x.seatsPerRow - (x.gaps?.length || 0)) || 0), 0);

  async function save(asDraft = false) {
    setSaving(true);
    setErrors([]);
    try {
      const body = { ...form, date: new Date(form.date).toISOString(), durationMin: Number(form.durationMin), asDraft };
      await api(id ? `/events/${id}` : '/events', { method: id ? 'PUT' : 'POST', body });
      navigate('/organizer');
    } catch (e) {
      setErrors(e.details?.length ? e.details : [e.message]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  }

  async function cancelEvent() {
    await api(`/events/${id}/cancel`, { method: 'POST' });
    navigate('/organizer');
  }

  return (
    <div>
      <PageHeader title={id ? 'Редагування події' : 'Нова подія'}
        subtitle={id ? null : 'Після збереження подія потрапить на модерацію, а після схвалення — в афішу'} />

      {errors.length > 0 && (
        <ul className="mb-6 list-inside list-disc rounded-xl bg-danger/10 p-4 text-sm text-danger" role="alert">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}

      <form className="flex flex-col gap-8" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <section className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-line md:grid-cols-2">
          <h2 className="text-lg font-bold md:col-span-2">Про подію</h2>
          <Field className="md:col-span-2" label="Назва" required value={form.title} onChange={set('title')} />
          <Field label="Категорія" as="select" value={form.category} onChange={set('category')}>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Field>
          <Field label="Дата і час початку" type="datetime-local" required value={form.date} onChange={set('date')} />
          <Field label="Місто" required value={form.city} onChange={set('city')} />
          <Field label="Тривалість, хв" type="number" min="15" step="15" value={form.durationMin} onChange={set('durationMin')} />
          <Field label="Майданчик" required value={form.venueName} onChange={set('venueName')} />
          <Field label="Адреса" value={form.address} onChange={set('address')} />
          <PosterUpload event={{ id: id || 'new', category: form.category, title: form.title }} value={form.posterUrl || ''}
            onChange={(url) => setForm((f) => ({ ...f, posterUrl: url }))} />
          <Field className="md:col-span-2" label="Опис" as="textarea" value={form.description} onChange={set('description')} />
        </section>

        <section className="glass flex flex-col gap-4 rounded-3xl p-5">
          <div>
            <h2 className="text-lg font-bold">Пільгові квитки</h2>
            <p className="text-sm text-muted">Знижка від повної ціни місця. 0 — пільга вимкнена. На вході контролер перевірить документ.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {DISCOUNT_FIELDS.map(([k, label, doc]) => (
              <Field key={k} label={`${label}, %`} type="number" min="0" max="90" step="5" hint={`Документ: ${doc}`}
                value={form.discounts?.[k] ?? 0}
                onChange={(e) => setForm((f) => ({ ...f, discounts: { ...f.discounts, [k]: e.target.value === '' ? 0 : Number(e.target.value) } }))} />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-line">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Схема залу</h2>
              <p className="text-sm text-muted">Місткість: {seatsWord(capacity)}. Після початку продажу схему змінити не можна.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="self-center text-sm text-muted">Шаблон:</span>
              {[['theatre', 'Театр'], ['concert', 'Концерт'], ['standing', 'Без місць']].map(([k, l]) => (
                <Button key={k} type="button" size="sm" variant="outline" onClick={() => setForm({ ...form, sectors: TEMPLATES[k] })}>{l}</Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {form.sectors.map((s, i) => (
              <fieldset key={i} className="grid grid-cols-2 items-end gap-3 rounded-xl border border-line p-3 sm:grid-cols-4 lg:grid-cols-[90px_1fr_110px_110px_110px_110px_auto]">
                <legend className="sr-only">Сектор {i + 1}</legend>
                <Field label="Код" value={s.id} maxLength={12} onChange={(e) => setSector(i, { id: e.target.value.replace(/[^A-Za-z0-9_-]/g, '') })} />
                <Field label="Назва" value={s.name} onChange={(e) => setSector(i, { name: e.target.value })} />
                <Field label="Ціна, грн" type="number" min="0" step="10" value={s.basePrice} onChange={(e) => setSector(i, { basePrice: Number(e.target.value) })} />
                {s.kind === 'standing' ? (
                  <Field className="lg:col-span-2" label="Місткість" type="number" min="1" value={s.capacity} onChange={(e) => setSector(i, { capacity: Number(e.target.value) })} />
                ) : (
                  <>
                    <Field label="Рядів" type="number" min="1" max="40" value={s.rows} onChange={(e) => setSector(i, { rows: Number(e.target.value), gaps: [] })} />
                    <Field label="Місць у ряду" type="number" min="1" max="60" value={s.seatsPerRow} onChange={(e) => setSector(i, { seatsPerRow: Number(e.target.value), gaps: [] })} />
                  </>
                )}
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold" htmlFor={`c${i}`}>Колір</label>
                  <input id={`c${i}`} type="color" value={s.color} onChange={(e) => setSector(i, { color: e.target.value })} className="h-11 w-full cursor-pointer rounded-lg border border-line bg-card p-1" />
                </div>
                <Button type="button" variant="dangerGhost" disabled={form.sectors.length === 1} onClick={() => removeSector(i)}>Видалити</Button>
              </fieldset>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => addSector('seated')}>Додати сектор з місцями</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => addSector('standing')}>Додати зону без місць</Button>
          </div>

          <div className="rounded-xl bg-paper p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Попередній перегляд</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={gapMode} onChange={(e) => setGapMode(e.target.checked)} className="size-4 accent-ink" />
                Позначати проходи клацанням по місцю
              </label>
            </div>
            <SeatMap sectors={form.sectors.filter((s) => s.kind === 'standing' ? s.capacity > 0 : s.rows > 0 && s.seatsPerRow > 0)}
              mode="edit" readOnly={!gapMode} onSeatClick={toggleGap}
              prices={Object.fromEntries(form.sectors.map((s) => [s.id, s.basePrice]))} />
            <p className="text-center text-xs text-muted">Покупці бачитимуть ціну з урахуванням знижки за ранню покупку та попиту, наприклад {formatPrice(Math.ceil((form.sectors[0]?.basePrice || 0) * 0.85 / 10) * 10)} за {form.sectors[0]?.name} за місяць до події.</p>
          </div>
        </section>

        <div className="flex flex-wrap justify-between gap-3">
          <div>
            {id && status !== 'cancelled' && <Button type="button" variant="dangerGhost" onClick={() => setConfirmCancel(true)}>Скасувати подію</Button>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => navigate('/organizer')}>Назад</Button>
            {(!id || status === 'draft') && <Button type="button" variant="outline" loading={saving} onClick={() => save(true)}>Зберегти чернетку</Button>}
            <Button type="submit" loading={saving}>{id && status === 'published' ? 'Зберегти зміни' : 'Надіслати на модерацію'}</Button>
          </div>
        </div>
      </form>

      <Modal open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Скасувати подію?"
        footer={<>
          <Button variant="outline" onClick={() => setConfirmCancel(false)}>Не скасовувати</Button>
          <Button variant="danger" onClick={cancelEvent}>Скасувати подію</Button>
        </>}>
        Усім покупцям автоматично повернеться 100 % вартості квитків, а подія зникне з афіші. Цю дію не можна відмінити.
      </Modal>
    </div>
  );
}
