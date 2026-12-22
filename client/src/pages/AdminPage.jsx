import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, apiBlob } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Field from '../components/Field';
import { Loader, ErrorState, PageHeader } from '../components/States';
import { BENEFIT_STATUS, CATEGORY_LABELS, FARE_LABELS, ROLE_LABELS, STATUS_LABELS, formatDate, formatDateTime, formatPrice, percent } from '../utils/format';

export default function AdminPage() {
  const [tab, setTab] = useState('moderation');
  const summary = useApi('/admin/summary');

  return (
    <div>
      <PageHeader eyebrow="Платформа" title="Адміністрування" />
      {summary.loading ? <Loader /> : summary.error ? <ErrorState error={summary.error} /> : (
        <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard accent label="Виручка платформи" value={formatPrice(summary.data.revenue)} />
          <StatCard label="Продано квитків" value={summary.data.sold.toLocaleString('uk-UA')} hint={`заповненість ${percent(summary.data.occupancy)}`} />
          <StatCard label="Подій" value={summary.data.events} hint={`на модерації ${summary.data.pending}`} />
          <StatCard label="Користувачів" value={Object.values(summary.data.users).reduce((a, b) => a + b, 0)}
            hint={Object.entries(summary.data.users).map(([r, n]) => `${ROLE_LABELS[r].toLowerCase()} ${n}`).join(', ')} />
        </div>
      )}

      <div className="mb-4 glass inline-flex rounded-full p-1" role="tablist">
        {[['moderation', 'Модерація подій'], ['benefits', 'Пільги'], ['users', 'Користувачі']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
            {l}
            {k === 'benefits' && summary.data?.benefitsPending > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-gold px-1.5 text-[11px] text-paper">{summary.data.benefitsPending}</span>
            )}
          </button>
        ))}
      </div>
      {tab === 'moderation' ? <Moderation onChange={summary.reload} /> : tab === 'benefits' ? <Benefits onChange={summary.reload} /> : <Users />}
    </div>
  );
}

function Moderation({ onChange }) {
  const [status, setStatus] = useState('pending');
  const list = useApi('/admin/events', { query: { status } });
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);

  async function moderate(id, decision, why) {
    setError(null);
    try {
      await api(`/admin/events/${id}/moderate`, { method: 'PATCH', body: { decision, reason: why } });
      setRejecting(null);
      setReason('');
      list.reload();
      onChange();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {['pending', 'published', 'rejected', 'cancelled', ''].map((s) => (
          <Button key={s || 'all'} size="sm" variant={status === s ? 'dark' : 'outline'} onClick={() => setStatus(s)}>{s ? STATUS_LABELS[s] : 'Усі'}</Button>
        ))}
      </div>
      {error && <p className="mb-3 text-sm text-danger" role="alert">{error}</p>}
      {list.loading ? <Loader /> : list.error ? <ErrorState error={list.error} /> : (
        <DataTable rows={list.data.events} empty="Немає подій з таким статусом" columns={[
          { key: 'title', label: 'Подія', render: (e) => <div className="min-w-52"><Link to={`/events/${e.id}`} className="font-semibold hover:underline">{e.title}</Link><p className="text-xs text-muted">{CATEGORY_LABELS[e.category]} · {e.venueName}, {e.city}</p></div> },
          { key: 'organizer', label: 'Організатор', render: (e) => e.organizer?.name, sortValue: (e) => e.organizer?.name || '' },
          { key: 'date', label: 'Дата', render: (e) => <span className="whitespace-nowrap">{formatDateTime(e.date)}</span>, sortValue: (e) => new Date(e.date).getTime() },
          { key: 'capacity', label: 'Місць', align: 'right' },
          { key: 'status', label: 'Статус', render: (e) => <Badge status={e.status} /> },
          { key: 'actions', label: '', sortable: false, render: (e) => (
            <div className="flex justify-end gap-1">
              {e.status !== 'published' && e.status !== 'cancelled' && <Button size="sm" onClick={() => moderate(e.id, 'approve')}>Опублікувати</Button>}
              {e.status !== 'rejected' && e.status !== 'cancelled' && <Button size="sm" variant="outline" onClick={() => setRejecting(e)}>Відхилити</Button>}
            </div>
          ) },
        ]} />
      )}

      <Modal open={Boolean(rejecting)} onClose={() => setRejecting(null)} title="Відхилити подію"
        footer={<>
          <Button variant="outline" onClick={() => setRejecting(null)}>Скасувати</Button>
          <Button variant="danger" disabled={!reason.trim()} onClick={() => moderate(rejecting.id, 'reject', reason.trim())}>Відхилити</Button>
        </>}>
        <p className="mb-3">«{rejecting?.title}» зникне з афіші. Організатор побачить причину і зможе виправити подію.</p>
        <Field label="Причина" as="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Наприклад: не вказано адресу майданчика" />
      </Modal>
    </>
  );
}

function Users() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const list = useApi('/admin/users', { query: { q } });
  const [error, setError] = useState(null);

  async function update(id, patch) {
    setError(null);
    try {
      await api(`/admin/users/${id}`, { method: 'PATCH', body: patch });
      list.reload();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <Field className="mb-4 max-w-sm" label="Пошук" placeholder="Ім'я або e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <p className="mb-3 text-sm text-danger" role="alert">{error}</p>}
      {list.loading ? <Loader /> : list.error ? <ErrorState error={list.error} /> : (
        <DataTable rows={list.data.users} columns={[
          { key: 'name', label: "Ім'я", render: (u) => <div><p className="font-semibold">{u.name}</p><p className="text-xs text-muted">{u.email}</p></div> },
          { key: 'city', label: 'Місто' },
          { key: 'createdAt', label: 'Зареєстровано', render: (u) => new Date(u.createdAt).toLocaleDateString('uk-UA'), sortValue: (u) => new Date(u.createdAt).getTime() },
          { key: 'role', label: 'Роль', render: (u) => (
            <select aria-label={`Роль ${u.name}`} value={u.role} disabled={u.id === me.id} onChange={(e) => update(u.id, { role: e.target.value })}
              className="h-9 rounded-lg border border-line bg-card px-2 text-sm">
              {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          ) },
          { key: 'isBlocked', label: 'Стан', render: (u) => u.isBlocked ? <Badge tone="danger">Заблоковано</Badge> : <Badge tone="ok">Активний</Badge>, sortValue: (u) => Number(u.isBlocked) },
          { key: 'actions', label: '', sortable: false, render: (u) => u.id !== me.id && (
            <Button size="sm" variant={u.isBlocked ? 'outline' : 'dangerGhost'} onClick={() => update(u.id, { isBlocked: !u.isBlocked })}>
              {u.isBlocked ? 'Розблокувати' : 'Заблокувати'}
            </Button>
          ) },
        ]} />
      )}
    </>
  );
}

const REJECT_REASONS = [
  'Фото нечітке: не видно ПІБ або номера документа',
  'ПІБ у заявці не збігається з документом',
  'Документ не дає права на цю пільгу',
  'Строк дії документа минув',
];

// Перевірка документів на пільги: фото, ПІБ, рішення
function Benefits({ onChange }) {
  const [status, setStatus] = useState('pending');
  const list = useApi('/admin/benefits', { query: { status } });
  const [error, setError] = useState(null);
  const [rejecting, setRejecting] = useState(null); // { request, decision: 'reject' | 'revoke' }
  const [reason, setReason] = useState('');

  async function decide(id, decision, why) {
    setError(null);
    try {
      await api(`/admin/benefits/${id}`, { method: 'PATCH', body: { decision, reason: why } });
      setRejecting(null);
      setReason('');
      list.reload();
      onChange();
    } catch (e) {
      setError(e.message);
      list.reload();
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {['pending', 'approved', 'rejected', 'revoked'].map((s) => (
          <Button key={s} size="sm" variant={status === s ? 'dark' : 'outline'} onClick={() => setStatus(s)}>
            {BENEFIT_STATUS[s][0]}{s === 'pending' && list.data ? ` · ${list.data.pending}` : ''}
          </Button>
        ))}
      </div>
      {error && <p className="mb-3 text-sm text-danger" role="alert">{error}</p>}
      {list.loading ? <Loader /> : list.error ? <ErrorState error={list.error} /> : list.data.requests.length === 0 ? (
        <p className="glass rounded-3xl p-8 text-center text-muted">{status === 'pending' ? 'Нових заявок немає — усі документи перевірено.' : 'Тут поки порожньо.'}</p>
      ) : status === 'pending' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.data.requests.map((r) => (
            <BenefitCard key={r.id} r={r} onApprove={() => decide(r.id, 'approve')} onReject={() => setRejecting({ request: r, decision: 'reject' })} />
          ))}
        </div>
      ) : (
        <DataTable rows={list.data.requests} columns={[
          { key: 'user', label: 'Покупець', render: (r) => <div><p className="font-semibold">{r.user?.name}</p><p className="text-xs text-muted">{r.user?.email}</p></div>, sortValue: (r) => r.user?.name || '' },
          { key: 'category', label: 'Пільга', render: (r) => FARE_LABELS[r.category] },
          { key: 'fullName', label: 'ПІБ у документі', render: (r) => <span>{r.fullName} <span className="text-muted">…{r.docTail}</span></span> },
          { key: 'reviewedAt', label: 'Розглянуто', render: (r) => <div className="whitespace-nowrap">{formatDateTime(r.reviewedAt)}<p className="text-xs text-muted">{r.reviewedBy || (r.ai?.decided && '🤖 ШІ')}</p></div>, sortValue: (r) => new Date(r.reviewedAt).getTime() },
          { key: 'status', label: 'Результат', sortable: false, render: (r) => (
            <div className="max-w-64">
              <Badge tone={BENEFIT_STATUS[r.status][1]}>{BENEFIT_STATUS[r.status][0]}</Badge>
              <p className="mt-1 text-xs text-muted">{r.status === 'approved' ? `до ${formatDate(r.validUntil, { year: 'numeric' })}` : r.reason}</p>
            </div>
          ) },
          { key: 'actions', label: '', sortable: false, render: (r) => r.status === 'approved' && (
            <Button size="sm" variant="dangerGhost" onClick={() => setRejecting({ request: r, decision: 'revoke' })}>Скасувати</Button>
          ) },
        ]} />
      )}

      <Modal open={Boolean(rejecting)} onClose={() => setRejecting(null)}
        title={rejecting?.decision === 'revoke' ? 'Скасувати підтвердження' : 'Відхилити заявку'}
        footer={<>
          <Button variant="outline" onClick={() => setRejecting(null)}>Назад</Button>
          <Button variant="danger" disabled={!reason.trim()} onClick={() => decide(rejecting.request.id, rejecting.decision, reason.trim())}>
            {rejecting?.decision === 'revoke' ? 'Скасувати пільгу' : 'Відхилити'}
          </Button>
        </>}>
        <p className="mb-3">{rejecting?.request.user?.name} побачить причину у своєму кабінеті{rejecting?.decision === 'reject' ? ' і зможе подати документ ще раз' : ''}.</p>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {REJECT_REASONS.map((t) => (
            <button key={t} type="button" onClick={() => setReason(t)}
              className={`rounded-full px-3 py-1 text-xs ring-1 ${reason === t ? 'bg-ink text-paper ring-ink' : 'ring-line hover:ring-white/40'}`}>{t}</button>
          ))}
        </div>
        <Field label="Причина" as="textarea" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
}

function BenefitCard({ r, onApprove, onReject }) {
  const [src, setSrc] = useState(null);
  const [err, setErr] = useState(null);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    let url;
    apiBlob(`/admin/benefits/${r.id}/document`).then((b) => { url = URL.createObjectURL(b); setSrc(url); }).catch((e) => setErr(e.message));
    return () => url && URL.revokeObjectURL(url);
  }, [r.id]);
  const nameMatches = r.user?.name && r.fullName.toLowerCase().split(/\s+/).filter((w) => r.user.name.toLowerCase().includes(w)).length >= 2;

  return (
    <article className="glass flex flex-col gap-4 rounded-[28px] p-5">
      <button type="button" onClick={() => src && setZoom(true)} aria-label="Збільшити фото документа"
        className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-black/40 ring-1 ring-line">
        {src ? <img src={src} alt={`Документ: ${r.fullName}`} className="size-full object-contain" />
          : <span className="text-sm text-muted">{err || 'Завантаження фото…'}</span>}
      </button>
      {r.ai && <p className="rounded-2xl bg-gold/10 px-3 py-2 text-sm text-gold">🤖 ШІ передав на ручну перевірку: {r.ai.reason}</p>}
      <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-muted">Пільга</dt><dd className="font-semibold">{FARE_LABELS[r.category]}</dd>
        <dt className="text-muted">ПІБ у заявці</dt><dd className="font-semibold">{r.fullName}</dd>
        <dt className="text-muted">Номер</dt><dd>…{r.docTail}</dd>
        <dt className="text-muted">Акаунт</dt>
        <dd>{r.user?.name} <span className="text-muted">· {r.user?.email}</span>
          {!nameMatches && <span className="mt-0.5 block text-xs text-warn">Ім'я в акаунті відрізняється від ПІБ — перевірте уважніше</span>}
        </dd>
        <dt className="text-muted">Подано</dt><dd>{formatDateTime(r.createdAt)}</dd>
      </dl>
      <div className="mt-auto flex flex-wrap gap-2">
        <Button size="sm" onClick={onApprove}>Підтвердити</Button>
        <Button size="sm" variant="outline" onClick={onReject}>Відхилити</Button>
      </div>
      <Modal open={zoom} onClose={() => setZoom(false)} title={r.fullName}>
        {src && <img src={src} alt={`Документ: ${r.fullName}`} className="w-full rounded-xl" />}
      </Modal>
    </article>
  );
}
