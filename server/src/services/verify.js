import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import Event from '../models/Event.js';
import { parseQrPayload } from './qr.js';
import { FARES } from './fares.js';

// Алгоритм 3. Перевірка квитка на вході.
//
// 1. Розібрати вміст QR і перевірити цифровий підпис → інакше «підробка».
// 2. Знайти квиток у БД і переконатися, що дані в QR збігаються з БД.
// 3. Перевірити, що квиток саме на ту подію, яку обслуговує контролер.
// 4. Статус «повернено» → недійсний; «використано» → повідомити, коли саме.
// 5. Атомарно позначити квиток використаним (умова status = active),
//    щоб той самий квиток не пропустили двічі через два сканери одночасно.
//
// Результати: valid | used | refunded | wrong_event | forged | not_found
export async function verifyTicket({ payload, eventId, controllerId }) {
  const parsed = parseQrPayload(payload);
  if (!parsed.ok) return { result: 'forged', message: 'Підпис недійсний — квиток підроблено або пошкоджено' };

  if (!mongoose.isValidObjectId(parsed.ticketId)) return { result: 'not_found', message: 'Квиток не знайдено' };
  const ticket = await Ticket.findById(parsed.ticketId).lean();
  if (!ticket || String(ticket.event) !== parsed.eventId || ticket.seatKey !== parsed.seatKey) {
    return { result: 'not_found', message: 'Квиток не знайдено в системі' };
  }

  const event = await Event.findById(ticket.event, { title: 1, date: 1 }).lean();
  const fare = FARES[ticket.fare || 'full'];
  const info = {
    ticketId: String(ticket._id), eventTitle: event?.title, sectorName: ticket.sectorName,
    seatLabel: ticket.seatLabel, usedAt: ticket.usedAt, fare: ticket.fare || 'full', fareLabel: fare.label,
    // Для пільгового квитка контролер має перевірити документ
    checkDocument: fare.doc ? `Пільговий квиток: перевірте ${fare.doc}` : null,
    // Пільгу підтверджено адміністратором онлайн: контролер звіряє ПІБ і останні символи номера
    benefit: ticket.benefit?.fullName
      ? { fullName: ticket.benefit.fullName, docTail: ticket.benefit.docTail, validUntil: ticket.benefit.validUntil }
      : null,
  };

  if (eventId && String(ticket.event) !== String(eventId)) {
    return { result: 'wrong_event', message: `Квиток на іншу подію: «${event?.title}»`, ticket: info };
  }
  if (ticket.status === 'refunded') return { result: 'refunded', message: 'Квиток повернено, вхід заборонено', ticket: info };
  if (ticket.status === 'used') return { result: 'used', message: 'Квиток уже використано', ticket: info };

  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: 'active' },
    { status: 'used', usedAt: new Date(), scannedBy: controllerId },
    { new: true }
  ).lean();
  if (!updated) return { result: 'used', message: 'Квиток щойно використано на іншому вході', ticket: info };

  return { result: 'valid', message: 'Квиток дійсний, вхід дозволено', ticket: { ...info, usedAt: updated.usedAt } };
}
