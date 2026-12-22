import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import SeatMap from '../components/SeatMap';
import { Loader, ErrorState } from '../components/States';
import { downloadTicketPdf } from '../utils/ticketPdf';
import { formatDateTime, formatPrice, FARE_LABELS, FARE_DOCS } from '../utils/format';

export default function TicketPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi(`/tickets/${id}`);
  const event = useApi(data ? `/events/${data.ticket.event._id}` : null);
  const [qr, setQr] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (data?.ticket) QRCode.toDataURL(data.ticket.qrPayload, { width: 520, margin: 1, color: { dark: '#161514', light: '#FFFFFF' } }).then(setQr);
  }, [data]);

  async function refund() {
    setBusy(true);
    try {
      const r = await api(`/tickets/${id}/refund`, { method: 'POST' });
      setMsg(r.toGiftCard > 0
        ? `Квиток повернено: ${formatPrice(r.toCard)} надійде на картку, ${formatPrice(r.toGiftCard)} повернуто на подарунковий сертифікат.`
        : `Квиток повернено. На картку надійде ${formatPrice(r.refundAmount)}.`);
      setConfirm(false);
      reload();
    } catch (e) {
      setMsg(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} />;
  const t = data.ticket;
  const active = t.status === 'active';

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/my/tickets" className="no-print mb-4 inline-block text-sm text-muted hover:text-ink">← Усі квитки</Link>

      <article className="glass grid overflow-hidden rounded-[32px] md:grid-cols-[1fr_auto_auto]">
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="font-wide text-sm font-extrabold tracking-[0.06em] text-gold uppercase">EventPass</span>
            <Badge status={t.status} />
          </div>
          <h1 className="text-4xl font-semibold">{t.event.title}</h1>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
            <div><dt className="text-sm text-muted">Коли</dt><dd className="font-semibold">{formatDateTime(t.event.date)}</dd></div>
            <div><dt className="text-sm text-muted">Де</dt><dd className="font-semibold">{t.event.venueName}, {t.event.city}</dd></div>
            <div><dt className="text-sm text-muted">Сектор</dt><dd className="font-semibold">{t.sectorName}</dd></div>
            <div><dt className="text-sm text-muted">Місце</dt><dd className="font-semibold">{t.seatLabel}</dd></div>
            <div><dt className="text-sm text-muted">Ціна</dt><dd className="font-semibold">
              {formatPrice(t.price)}{t.fare && t.fare !== 'full' && <span className="ml-2 text-sm font-normal text-muted">({FARE_LABELS[t.fare].toLowerCase()})</span>}
            </dd></div>
            <div><dt className="text-sm text-muted">Власник</dt><dd className="font-semibold">{t.user.name}</dd></div>
          </dl>
          {t.status === 'used' && <p className="text-sm text-muted">Пройдено на вході {formatDateTime(t.usedAt)}</p>}
          {t.fare && t.fare !== 'full' && t.status === 'active' && (
            <p className="rounded-2xl border border-ice/30 bg-ice/10 px-3 py-2 text-sm">Пільговий квиток: візьміть на вхід {FARE_DOCS[t.fare]}{t.benefit?.fullName ? ` на ім'я ${t.benefit.fullName} (номер закінчується на ${t.benefit.docTail})` : ''}.</p>
          )}
          {t.status === 'refunded' && <p className="text-sm text-muted">Повернено {formatDateTime(t.refundedAt)}, сума {formatPrice(t.refundAmount)}</p>}
        </div>
        <div className="perforation hidden w-3 bg-card md:block" aria-hidden />
        <div className="flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#F6D7A4] to-accent p-6 text-paper">
          {qr && <img src={qr} alt="QR-код квитка" className={`size-52 rounded-lg bg-white p-2 ${active ? '' : 'opacity-25 grayscale'}`} />}
          <p className="text-sm font-semibold">{active ? 'Покажіть код на вході' : 'Код недійсний'}</p>
          <p className="text-xs tabular-nums">№ {t.id.slice(-10).toUpperCase()}</p>
        </div>
      </article>

      {msg && <p className="mt-4 rounded-lg bg-card px-4 py-3 ring-1 ring-line" role="status">{msg}</p>}

      <div className="no-print mt-4 flex flex-wrap gap-2">
        <Button variant="dark" onClick={() => downloadTicketPdf(t)}>Завантажити PDF</Button>
        <Button variant="outline" onClick={() => window.print()}>Надрукувати</Button>
        {t.refundable && <Button variant="dangerGhost" onClick={() => setConfirm(true)}>Повернути квиток</Button>}
      </div>

      {event.data && (
        <section className="glass no-print mt-8 rounded-3xl p-5">
          <h2 className="text-2xl font-semibold">Ваше місце в залі</h2>
          <SeatMap sectors={event.data.event.sectors} readOnly compact highlight={t.seatKey} />
        </section>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Повернути квиток?"
        footer={<>
          <Button variant="outline" onClick={() => setConfirm(false)}>Залишити квиток</Button>
          <Button variant="danger" loading={busy} onClick={refund}>Повернути за {formatPrice(t.refundQuote || 0)}</Button>
        </>}>
        <p>Ви отримаєте {formatPrice(t.refundQuote || 0)} з {formatPrice(t.price)}. Місце одразу повернеться в продаж, а QR-код перестане діяти.</p>
        {t.giftShare > 0 && <p className="mt-2 text-sm text-muted">Частину квитка було сплачено сертифікатом — пропорційна частина суми повернеться на сертифікат.</p>}
        <p className="mt-2 text-sm text-muted">За тиждень і більше до події повертається 100 %, пізніше — 80 %. Менше ніж за добу повернення неможливе.</p>
      </Modal>
    </div>
  );
}
