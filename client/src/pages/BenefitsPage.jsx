import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Field from '../components/Field';
import { Loader, ErrorState, PageHeader } from '../components/States';
import { BENEFIT_STATUS, formatDate, formatDateTime } from '../utils/format';
import { compressImage } from '../utils/imageCompress';

const ICONS = { student: '🎓', pensioner: '🌿', military: '🎖' };
const TYPICAL = { student: 25, pensioner: 30, military: 50 };

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('Не вдалося прочитати файл'));
  r.readAsDataURL(blob);
});

// Сторінка «Мої пільги»: подання документа на перевірку і стан кожної пільги
export default function BenefitsPage() {
  const { data, loading, error, reload } = useApi('/benefits/my');
  const [applying, setApplying] = useState(null);
  const [msg, setMsg] = useState(null);

  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const latest = (cat) => data.requests.find((r) => r.category === cat);

  async function withdraw(id) {
    setMsg(null);
    try { await api(`/benefits/${id}`, { method: 'DELETE' }); reload(); } catch (e) { setMsg(e.message); }
  }

  return (
    <div className="flex flex-col gap-10">
      <PageHeader eyebrow="Особистий кабінет" title="Мої пільги"
        subtitle={data.aiEnabled
          ? 'Документ спочатку перевіряє ШІ — зазвичай за кілька секунд. Сумнівні випадки розглядає адміністратор.'
          : 'Пільговий тариф відкривається після того, як адміністратор перевірить ваш документ. Зазвичай це займає до доби.'} />

      {msg && <p className="text-sm text-danger" role="alert">{msg}</p>}

      <section className="grid gap-4 md:grid-cols-3" aria-label="Пільги">
        {data.categories.map((c) => {
          const active = data.active[c.id];
          const last = latest(c.id);
          const status = active ? 'approved' : last?.status;
          return (
            <article key={c.id} className={`glass flex flex-col gap-4 rounded-[28px] p-6 ${applying === c.id ? 'ring-1 ring-gold/60' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-white/[0.07] text-2xl" aria-hidden>{ICONS[c.id]}</span>
                {status && <Badge tone={BENEFIT_STATUS[status][1]}>{BENEFIT_STATUS[status][0]}</Badge>}
              </div>
              <div>
                <h2 className="font-display text-2xl font-semibold uppercase">{c.label}</h2>
                <p className="mt-1 text-sm text-ink-soft">Документ: {c.doc}. Знижка зазвичай −{TYPICAL[c.id]} %, точну встановлює організатор події.</p>
              </div>

              <div className="mt-auto text-sm">
                {active ? (
                  <p className="text-ok">Діє до {formatDate(active.validUntil, { year: 'numeric' })} · {active.fullName}</p>
                ) : last?.status === 'pending' ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-ink-soft">Подано {formatDateTime(last.createdAt)}</p>
                    <Button size="sm" variant="ghost" onClick={() => withdraw(last.id)}>Відкликати</Button>
                  </div>
                ) : (
                  <>
                    {(last?.status === 'rejected' || last?.status === 'revoked') && last.reason && (
                      <p className="mb-3 rounded-2xl bg-danger/10 px-3 py-2 text-danger">Причина: {last.reason}</p>
                    )}
                    <Button size="sm" variant={applying === c.id ? 'gold' : 'outline'} arrow onClick={() => setApplying(c.id)}>
                      {last ? 'Подати ще раз' : 'Підтвердити пільгу'}
                    </Button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {applying && (
        <ApplyForm key={applying} aiEnabled={data.aiEnabled} category={data.categories.find((c) => c.id === applying)}
          onCancel={() => setApplying(null)} onDone={() => { setApplying(null); reload(); }} />
      )}

      <section className="glass grid gap-6 rounded-[28px] p-6 sm:p-8 md:grid-cols-3" aria-labelledby="how-title">
        <h2 id="how-title" className="sr-only">Як працює перевірка</h2>
        {[
          ['Подайте документ', 'Сфотографуйте документ так, щоб було видно ПІБ і номер. Фото стискається у вашому браузері перед відправкою.'],
          data.aiEnabled
            ? ['ШІ перевіряє', 'Звіряє тип документа, ПІБ, номер і строк дії. Якщо є сумніви, рішення ухвалює адміністратор. Після рішення фото видаляється з нашої бази.']
            : ['Адміністратор перевіряє', 'Він звіряє ПІБ і тип документа. Фото бачить лише адміністратор, і воно видаляється одразу після рішення.'],
          ['Купуйте зі знижкою', 'У кошику з\'явиться пільговий тариф. На вході контролер звірить ПІБ і останні 4 символи номера з документом.'],
        ].map(([t, d], i) => (
          <div key={t}>
            <span className="font-display text-sm text-gold">{String(i + 1).padStart(2, '0')}</span>
            <p className="mt-1 font-display text-xl font-semibold uppercase">{t}</p>
            <p className="mt-1 text-sm text-ink-soft">{d}</p>
          </div>
        ))}
      </section>

      {data.requests.length > 0 && (
        <section aria-labelledby="hist-title">
          <h2 id="hist-title" className="mb-3 text-2xl font-semibold">Історія заявок</h2>
          <ul className="glass divide-y divide-line rounded-[28px] px-5">
            {data.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <b>{data.categories.find((c) => c.id === r.category)?.label}</b>
                  <span className="text-muted"> · {r.fullName} · документ …{r.docTail} · {formatDateTime(r.createdAt)}</span>
                </span>
                <Badge tone={BENEFIT_STATUS[r.status][1]}>{BENEFIT_STATUS[r.status][0]}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-muted">Пільги можна обрати для кожного місця в кошику на сторінці події. <Link to="/" className="underline">Перейти до афіші</Link></p>
    </div>
  );
}

function ApplyForm({ aiEnabled, category, onCancel, onDone }) {
  const [form, setForm] = useState({ fullName: '', docNumber: '' });
  const [photo, setPhoto] = useState(null); // { blob, url }
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const ref = useRef(null);
  const input = useRef(null);

  useEffect(() => { ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, []);
  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo]);

  async function pick(file) {
    if (!file) return;
    setError(null);
    try {
      const { blob } = await compressImage(file, { maxSide: 1600 });
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch (e) { setError(e.message); }
  }

  async function submit(e) {
    e.preventDefault();
    if (!photo) { setError('Додайте фото документа'); return; }
    setBusy(true); setError(null);
    try {
      await api('/benefits', { method: 'POST', body: { category: category.id, ...form, image: await blobToDataUrl(photo.blob) } });
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <form ref={ref} onSubmit={submit} className="glass-strong grid gap-6 rounded-[32px] p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr]" aria-labelledby="apply-title">
      <div className="flex flex-col gap-4">
        <div>
          <p className="eyebrow">Заявка на пільгу</p>
          <h2 id="apply-title" className="mt-2 text-3xl font-semibold">{category.label}</h2>
          <p className="mt-1 text-sm text-ink-soft">Потрібен документ: {category.doc}. Підтвердження діє {category.validMonths === 12 ? '1 рік' : `${category.validMonths / 12} роки`}.</p>
        </div>
        <Field label="ПІБ як у документі" required minLength={5} maxLength={100} placeholder="Коваль Марія Іванівна"
          value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <Field label="Номер документа" required minLength={4} maxLength={30} placeholder="Наприклад: КВ 12345678"
          hint="Зберігаються лише останні 4 символи — їх звірить контролер на вході"
          value={form.docNumber} onChange={(e) => setForm({ ...form, docNumber: e.target.value })} />
        <p className="rounded-2xl bg-white/[0.05] px-4 py-3 text-xs leading-relaxed text-ink-soft">
          🔒 {aiEnabled
            ? 'Фото надсилається на перевірку сервісу Google Gemini, а в сумнівних випадках його бачить адміністратор. '
            : 'Фото документа бачить лише адміністратор. '}
          Після рішення воно видаляється з нашої бази, залишаються тільки ПІБ, останні 4 символи номера та строк дії пільги.
        </p>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <div className="mt-auto flex flex-wrap gap-2">
          <Button type="submit" loading={busy} arrow>Надіслати на перевірку</Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Скасувати</Button>
        </div>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
        className={`relative grid min-h-64 place-items-center overflow-hidden rounded-3xl border-2 border-dashed transition-colors ${dragging ? 'border-gold bg-gold/5' : 'border-white/15 bg-white/[0.03]'}`}>
        {photo ? (
          <>
            <img src={photo.url} alt="Фото документа" className="absolute inset-0 size-full object-contain p-3" />
            <Button type="button" size="sm" variant="dark" className="absolute right-3 bottom-3" onClick={() => input.current.click()}>Замінити фото</Button>
          </>
        ) : (
          <button type="button" onClick={() => input.current.click()} className="flex flex-col items-center gap-2 p-8 text-center">
            <span className="text-4xl" aria-hidden>📄</span>
            <span className="font-semibold">Перетягніть фото документа сюди</span>
            <span className="text-sm text-muted">або натисніть, щоб обрати файл · JPEG, PNG, WebP</span>
          </button>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
          aria-label="Фото документа" onChange={(e) => pick(e.target.files[0])} />
      </div>
    </form>
  );
}
