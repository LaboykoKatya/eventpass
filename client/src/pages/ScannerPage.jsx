import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import Button from '../components/Button';
import Field from '../components/Field';
import { Loader, ErrorState, EmptyState, PageHeader } from '../components/States';
import { formatDateTime, formatTime } from '../utils/format';

const RESULT_STYLE = {
  valid: { cls: 'bg-ok text-paper', title: 'Вхід дозволено' },
  used: { cls: 'bg-warn text-paper', title: 'Квиток уже використано' },
  refunded: { cls: 'bg-danger text-paper', title: 'Квиток повернено' },
  wrong_event: { cls: 'bg-warn text-paper', title: 'Квиток на іншу подію' },
  forged: { cls: 'bg-danger text-paper', title: 'Підробка' },
  not_found: { cls: 'bg-danger text-paper', title: 'Квиток не знайдено' },
};

export default function ScannerPage() {
  const events = useApi('/tickets/controller/events');
  const [eventId, setEventId] = useState('');
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState(null);
  const [manual, setManual] = useState('');
  const [history, setHistory] = useState([]);
  const scanner = useRef(null);
  const last = useRef({ code: '', at: 0 });

  useEffect(() => () => { scanner.current?.isScanning && scanner.current.stop().catch(() => {}); }, []);

  async function check(code) {
    // Той самий код протягом 3 секунд не перевіряється вдруге (камера бачить його в кожному кадрі)
    const now = Date.now();
    if (code === last.current.code && now - last.current.at < 3000) return;
    last.current = { code, at: now };
    try {
      const r = await api('/tickets/verify', { method: 'POST', body: { payload: code, eventId } });
      setResult(r);
      setHistory((h) => [{ ...r, at: new Date() }, ...h].slice(0, 8));
      if (navigator.vibrate) navigator.vibrate(r.result === 'valid' ? 80 : [80, 60, 80]);
      if (r.result === 'valid') events.reload();
    } catch (e) {
      setResult({ result: 'not_found', message: e.message });
    }
  }

  async function startCamera() {
    setCamError(null);
    try {
      scanner.current = new Html5Qrcode('qr-reader');
      await scanner.current.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, check, () => {});
      setScanning(true);
    } catch {
      setCamError('Не вдалося увімкнути камеру. Дозвольте доступ до камери в браузері або введіть код вручну.');
    }
  }

  async function stopCamera() {
    if (scanner.current?.isScanning) await scanner.current.stop();
    setScanning(false);
  }

  if (events.loading) return <Loader />;
  if (events.error) return <ErrorState error={events.error} onRetry={events.reload} />;
  const list = events.data.events;
  const selected = list.find((e) => e.id === eventId);

  if (list.length === 0) return <EmptyState title="Найближчим часом подій немає" text="Перевірка квитків доступна від 30 днів до початку події і до 12 годин після нього." />;

  const style = result && RESULT_STYLE[result.result];

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader eyebrow="Вхід на подію" title="Перевірка квитків" subtitle="Наведіть камеру на QR-код квитка відвідувача" />

      <Field label="Подія" as="select" value={eventId} onChange={(e) => { setEventId(e.target.value); setResult(null); }}>
        <option value="">Оберіть подію</option>
        {list.map((e) => <option key={e.id} value={e.id}>{e.title} — {formatDateTime(e.date)}</option>)}
      </Field>

      {selected && (
        <>
          <p className="mt-3 text-sm text-muted">Пройшли на вході: <b className="text-ink">{selected.checkedIn}</b> з {selected.total}</p>

          <div className="glass mt-4 overflow-hidden rounded-3xl">
            <div id="qr-reader" className="mx-auto w-full" />
            {!scanning && <div className="grid h-48 place-items-center text-sm text-white/60">Камера вимкнена</div>}
          </div>
          <div className="mt-3 flex gap-2">
            {scanning
              ? <Button variant="outline" className="flex-1" onClick={stopCamera}>Зупинити камеру</Button>
              : <Button className="flex-1" onClick={startCamera}>Увімкнути камеру</Button>}
          </div>
          {camError && <p className="mt-2 text-sm text-danger" role="alert">{camError}</p>}

          {style && (
            <div className={`mt-4 rounded-2xl p-5 ${style.cls}`} role="status" aria-live="assertive">
              <p className="font-display text-2xl font-bold">{style.title}</p>
              <p className="mt-1">{result.message}</p>
              {result.ticket && (
                <p className="mt-2 font-semibold">
                  {result.ticket.sectorName}, {result.ticket.seatLabel}
                  {result.result === 'used' && result.ticket.usedAt && ` · пройшов о ${formatTime(result.ticket.usedAt)}`}
                </p>
              )}
              {result.result === 'valid' && result.ticket?.checkDocument && (
                <p className="mt-3 flex items-center gap-2 rounded-xl bg-black/15 px-3 py-2 font-semibold">
                  <span aria-hidden>⚠</span>{result.ticket.checkDocument}
                </p>
              )}
              {result.result === 'valid' && result.ticket?.benefit && (
                <p className="mt-2 rounded-xl bg-black/15 px-3 py-2 text-sm">
                  Пільгу підтверджено онлайн. Звірте з документом: <b>{result.ticket.benefit.fullName}</b>, номер закінчується на <b>{result.ticket.benefit.docTail}</b>
                </p>
              )}
            </div>
          )}

          <form className="mt-6 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { last.current.code = ''; check(manual.trim()); } }}>
            <Field className="flex-1" label="Код вручну" hint="Якщо QR-код не зчитується, вставте текст коду" value={manual} onChange={(e) => setManual(e.target.value)} />
            <Button type="submit" variant="dark" className="mb-5">Перевірити</Button>
          </form>

          {history.length > 0 && (
            <section className="mt-4">
              <h2 className="mb-2 text-sm font-semibold text-muted">Останні перевірки</h2>
              <ul className="divide-y divide-line rounded-xl bg-card ring-1 ring-line">
                {history.map((h, i) => (
                  <li key={i} className="flex justify-between gap-3 px-4 py-2 text-sm">
                    <span>{h.ticket ? `${h.ticket.sectorName}, ${h.ticket.seatLabel}` : '—'}</span>
                    <span className={h.result === 'valid' ? 'font-semibold text-ok' : 'font-semibold text-danger'}>{RESULT_STYLE[h.result]?.title} · {formatTime(h.at)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
