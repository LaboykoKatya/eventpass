import crypto from 'node:crypto';
import mongoose from 'mongoose';
import config from '../config/index.js';
import SeatHold from '../models/SeatHold.js';
import Ticket from '../models/Ticket.js';
import Order from '../models/Order.js';
import Event from '../models/Event.js';
import GiftCard from '../models/GiftCard.js';
import { HttpError } from '../utils/http.js';
import { eventCapacity, isValidSeat, parseSeatKey, seatLabel, sectorCapacity } from './layout.js';
import { priceTable, refundAmount } from './pricing.js';
import { createQrPayload } from './qr.js';
import { availableFares, farePrice, FARES } from './fares.js';
import { activeBenefits } from './benefits.js';
import { giftCharge, normalizeGiftCode, splitProportionally, splitRefund } from './giftcards.js';
import { emitSeatChanges, emitSale } from '../socket.js';

const DUPLICATE_KEY = 11000;

// ---------- Допоміжні функції ----------

export async function occupancyOf(event) {
  const taken = await SeatHold.countDocuments({ event: event._id });
  const capacity = eventCapacity(event);
  return capacity ? taken / capacity : 0;
}

export async function currentPrices(event) {
  return priceTable(event, await occupancyOf(event));
}

// Стан усіх зайнятих місць події з погляду конкретного користувача
export async function seatStatusMap(eventId, userId) {
  const now = new Date();
  const holds = await SeatHold.find({ event: eventId }).lean();
  const map = {};
  let myExpiresAt = null;
  for (const h of holds) {
    if (h.status === 'held' && h.expiresAt < now) continue; // прострочене, скоро звільниться
    const mine = userId && String(h.user) === String(userId);
    if (mine && h.status === 'held') {
      map[h.seatKey] = 'mine';
      if (!myExpiresAt || h.expiresAt < myExpiresAt) myExpiresAt = h.expiresAt;
    } else {
      map[h.seatKey] = h.status; // 'held' | 'sold'
    }
  }
  return { seats: map, myExpiresAt };
}

async function broadcast(event, changes) {
  const { prices, factors } = await currentPrices(event);
  emitSeatChanges(event._id, { ...changes, prices, occupancy: factors.occupancy });
}

function assertOnSale(event) {
  if (!event || event.status !== 'published') throw new HttpError(404, 'Подію не знайдено або продаж закрито');
  if (new Date(event.date) <= new Date()) throw new HttpError(400, 'Подія вже відбулася');
}

// Вільні номери у фан-зоні: перші `quantity` номерів, яких немає серед зайнятих
async function pickStandingSlots(event, sector, quantity) {
  const taken = await SeatHold.find({ event: event._id, sectorId: sector.id }, { seatKey: 1 }).lean();
  const used = new Set(taken.map((t) => parseSeatKey(t.seatKey).slot));
  const result = [];
  for (let n = 1; n <= sector.capacity && result.length < quantity; n++) {
    if (!used.has(n)) result.push(`${sector.id}:GA:${n}`);
  }
  if (result.length < quantity) throw new HttpError(409, `У секторі «${sector.name}» залишилось лише ${result.length} квитків`);
  return result;
}

// ---------- Алгоритм 1. Тимчасове бронювання місць ----------
//
// 1. Перевірити, що подія в продажу та ліміт місць на одного покупця не перевищено.
// 2. Звільнити прострочені утримання на запитаних місцях.
// 3. По черзі вставити документ SeatHold для кожного місця.
//    Унікальний індекс (event, seatKey) не дозволить вставити місце, яке вже хтось утримує:
//    у такому разі БД поверне помилку дублювання ключа.
// 4. Якщо хоча б одне місце зайняте — видалити вже вставлені (відкат) і повернути 409.
// 5. Усім, хто дивиться на подію, надіслати оновлення через WebSocket.
export async function holdSeats({ user, eventId, seats = [], sectorId, quantity = 1 }) {
  const event = await Event.findById(eventId);
  assertOnSale(event);
  const now = new Date();

  const myActive = await SeatHold.find({ event: event._id, user: user._id, status: 'held', expiresAt: { $gt: now } }).lean();
  const mySold = await SeatHold.countDocuments({ event: event._id, user: user._id, status: 'sold' });

  let seatKeys;
  let standingSector = null;
  if (sectorId) {
    standingSector = event.sectors.find((s) => s.id === sectorId && s.kind === 'standing');
    if (!standingSector) throw new HttpError(400, 'Сектор не знайдено');
    quantity = Math.floor(Number(quantity));
    if (!(quantity >= 1)) throw new HttpError(400, 'Кількість квитків має бути не менше 1');
  } else {
    seatKeys = [...new Set(seats.map(String))].filter((k) => !myActive.some((h) => h.seatKey === k));
    if (seats.length === 0) throw new HttpError(400, 'Не обрано жодного місця');
    const invalid = seatKeys.filter((k) => !isValidSeat(event, k));
    if (invalid.length) throw new HttpError(400, 'Таких місць немає в залі', { seats: invalid });
    quantity = seatKeys.length;
  }

  if (myActive.length + mySold + quantity > config.maxSeatsPerOrder) {
    throw new HttpError(400, `На одну подію можна придбати не більше ${config.maxSeatsPerOrder} квитків`);
  }
  if (quantity === 0) return { held: [], expiresAt: myActive[0]?.expiresAt };

  // Усі місця в кошику мають спільний таймер, який стартує з першим обраним місцем
  const expiresAt = myActive.length
    ? new Date(Math.min(...myActive.map((h) => h.expiresAt.getTime())))
    : new Date(now.getTime() + config.holdMinutes * 60 * 1000);
  const { prices } = await currentPrices(event);

  // Для фан-зони вільні номери можуть зайняти паралельно, тому кілька спроб
  for (let attempt = 0; attempt < 3; attempt++) {
    if (standingSector) seatKeys = await pickStandingSlots(event, standingSector, quantity);

    await SeatHold.deleteMany({ event: event._id, seatKey: { $in: seatKeys }, status: 'held', expiresAt: { $lt: now } });

    const inserted = [];
    const conflicts = [];
    for (const seatKey of seatKeys) {
      const { sectorId: sid } = parseSeatKey(seatKey);
      try {
        const doc = await SeatHold.create({
          event: event._id, seatKey, sectorId: sid, user: user._id,
          status: 'held', basePrice: prices[sid], fare: 'full', price: prices[sid], expiresAt,
        });
        inserted.push(doc._id);
      } catch (err) {
        if (err.code !== DUPLICATE_KEY) throw err;
        conflicts.push(seatKey);
        break;
      }
    }

    if (conflicts.length === 0) {
      await broadcast(event, { held: seatKeys });
      return { held: seatKeys, expiresAt };
    }

    await SeatHold.deleteMany({ _id: { $in: inserted } }); // відкат
    if (!standingSector) throw new HttpError(409, 'Це місце щойно зайняв інший покупець', { seats: conflicts });
  }
  throw new HttpError(409, 'Не вдалося зарезервувати квитки, спробуйте ще раз');
}

export async function releaseSeats({ user, eventId, seats }) {
  const event = await Event.findById(eventId);
  if (!event) throw new HttpError(404, 'Подію не знайдено');
  const filter = { event: event._id, user: user._id, status: 'held' };
  if (Array.isArray(seats) && seats.length) filter.seatKey = { $in: seats.map(String) };
  const holds = await SeatHold.find(filter, { seatKey: 1 }).lean();
  await SeatHold.deleteMany({ _id: { $in: holds.map((h) => h._id) } });
  const released = holds.map((h) => h.seatKey);
  if (released.length) await broadcast(event, { released });
  return { released };
}

// Кошик користувача: утримані місця з цінами та часом закінчення бронювання
export async function getCart({ user, eventId }) {
  const event = await Event.findById(eventId);
  if (!event) throw new HttpError(404, 'Подію не знайдено');
  const holds = await SeatHold.find({
    event: event._id, user: user._id, status: 'held', expiresAt: { $gt: new Date() },
  }).lean();
  const items = holds.map((h) => {
    const sector = event.sectors.find((s) => s.id === h.sectorId);
    return {
      seatKey: h.seatKey, sectorName: sector?.name, color: sector?.color, label: seatLabel(event, h.seatKey),
      fare: h.fare || 'full', fullPrice: h.basePrice ?? h.price, price: h.price,
    };
  });
  const expiresAt = holds.length ? new Date(Math.min(...holds.map((h) => h.expiresAt.getTime()))) : null;
  const mine = await activeBenefits(user._id);
  // verified — чи підтверджена в покупця ця пільга (лише тоді тариф можна обрати)
  const fares = availableFares(event).map((f) => ({ ...f, verified: f.id === 'full' || Boolean(mine[f.id]) }));
  return { items, total: items.reduce((s, i) => s + i.price, 0), expiresAt, fares };
}

// Зміна тарифу (повний / пільговий) для місця в кошику: ціна перераховується від повної ціни місця
export async function setFare({ user, eventId, seatKey, fare }) {
  const event = await Event.findById(eventId);
  assertOnSale(event);
  const option = availableFares(event).find((f) => f.id === fare);
  if (!option) throw new HttpError(400, 'Ця пільга недоступна на подію');
  if (fare !== 'full' && !(await activeBenefits(user._id))[fare]) {
    throw new HttpError(403, `Пільгу «${option.label}» ще не підтверджено. Подайте документ у розділі «Мої пільги»`);
  }
  const hold = await SeatHold.findOne({ event: event._id, user: user._id, seatKey: String(seatKey), status: 'held', expiresAt: { $gt: new Date() } });
  if (!hold) throw new HttpError(410, 'Місце вже не у вашому кошику');
  const full = hold.basePrice ?? hold.price;
  hold.basePrice = full;
  hold.fare = fare;
  hold.price = farePrice(full, option.discount);
  await hold.save();
  return getCart({ user, eventId });
}

// Повернення коштів на сертифікат (повернення квитка або скасування події).
// Якщо термін дії вже минув, сертифікат подовжується на 30 днів, щоб кошти можна було використати.
export async function creditGiftCard(giftCardId, amount, { order, note }) {
  if (!giftCardId || !(amount > 0)) return;
  const card = await GiftCard.findById(giftCardId);
  if (!card) return;
  const minExpiry = new Date(Date.now() + 30 * 86400e3);
  await GiftCard.updateOne(
    { _id: card._id },
    {
      $inc: { balance: amount },
      $push: { history: { kind: 'refund', amount, order, note } },
      ...(card.expiresAt < minExpiry ? { $set: { expiresAt: minExpiry } } : {}),
    }
  );
}

// ---------- Алгоритм 2. Оформлення замовлення ----------
//
// 1. Взяти активні (не прострочені) утримання користувача на цю подію.
// 2. Імітувати оплату.
// 3. Атомарно перевести кожне утримання у статус «продано» з умовою, що воно ще не прострочене.
//    Якщо хоча б одне не вдалося — повернути вже переведені назад у «утримано» і скасувати.
// 4. Створити квитки з QR-кодами, підписаними HMAC, і замовлення.
// 5. Якщо вказано подарунковий сертифікат — атомарно списати з нього min(залишок, сума замовлення);
//    списану суму розподілити між квитками пропорційно цінам (метод найбільших залишків).
export async function checkout({ user, eventId, giftCode }) {
  const event = await Event.findById(eventId);
  assertOnSale(event);
  const now = new Date();
  const holds = await SeatHold.find({ event: event._id, user: user._id, status: 'held', expiresAt: { $gt: now } });
  if (holds.length === 0) throw new HttpError(410, 'Час бронювання минув. Оберіть місця ще раз');

  // Повторна перевірка пільг: підтвердження могли скасувати або воно могло закінчитися
  const benefits = await activeBenefits(user._id);
  const unverified = holds.find((h) => h.fare && h.fare !== 'full' && !benefits[h.fare]);
  if (unverified) {
    throw new HttpError(403, `Пільгу «${FARES[unverified.fare].label}» не підтверджено. Змініть тариф на повний`);
  }

  // Сертифікат перевіряємо до списання, щоб одразу повідомити про помилку в коді
  let card = null;
  if (giftCode) {
    const code = normalizeGiftCode(giftCode);
    card = code && (await GiftCard.findOne({ code }));
    if (!card) throw new HttpError(404, 'Сертифікат з таким кодом не знайдено');
    if (card.expiresAt < now) throw new HttpError(400, 'Термін дії сертифіката минув');
    if (card.balance <= 0) throw new HttpError(400, 'На сертифікаті не залишилось коштів');
  }

  const paymentRef = 'PAY-' + crypto.randomBytes(5).toString('hex').toUpperCase(); // імітація платіжного шлюзу
  const orderId = new mongoose.Types.ObjectId();

  const converted = [];
  for (const h of holds) {
    const ticketId = new mongoose.Types.ObjectId();
    const res = await SeatHold.updateOne(
      { _id: h._id, status: 'held', expiresAt: { $gt: new Date() } },
      { $set: { status: 'sold', ticket: ticketId }, $unset: { expiresAt: 1 } }
    );
    if (res.modifiedCount !== 1) {
      await SeatHold.updateMany(
        { _id: { $in: converted.map((c) => c.hold._id) } },
        { $set: { status: 'held', expiresAt: h.expiresAt }, $unset: { ticket: 1 } }
      );
      throw new HttpError(410, 'Час бронювання минув під час оплати. Кошти не списано');
    }
    converted.push({ hold: h, ticketId });
  }

  const total = converted.reduce((s, c) => s + c.hold.price, 0);

  // Атомарне списання з сертифіката: умова balance ≥ суми не дасть витратити ті самі кошти двічі
  let giftAmount = 0;
  if (card) {
    giftAmount = giftCharge(card.balance, total);
    const charged = await GiftCard.findOneAndUpdate(
      { _id: card._id, balance: { $gte: giftAmount }, expiresAt: { $gt: new Date() } },
      { $inc: { balance: -giftAmount }, $push: { history: { kind: 'charge', amount: -giftAmount, order: orderId, note: event.title } } },
      { new: true }
    );
    if (!charged) {
      await SeatHold.updateMany(
        { _id: { $in: converted.map((c) => c.hold._id) } },
        { $set: { status: 'held', expiresAt: converted[0].hold.expiresAt }, $unset: { ticket: 1 } }
      );
      throw new HttpError(409, 'Залишок сертифіката щойно змінився. Спробуйте ще раз');
    }
  }
  const giftShares = splitProportionally(giftAmount, converted.map((c) => c.hold.price));

  const tickets = converted.map(({ hold, ticketId }, i) => {
    const sector = event.sectors.find((s) => s.id === hold.sectorId);
    return {
      _id: ticketId, order: orderId, event: event._id, user: user._id,
      seatKey: hold.seatKey, sectorId: hold.sectorId, sectorName: sector?.name || hold.sectorId,
      seatLabel: seatLabel(event, hold.seatKey), price: hold.price, fullPrice: hold.basePrice ?? hold.price,
      fare: hold.fare || 'full', giftShare: giftShares[i],
      ...(benefits[hold.fare] && { benefit: {
        request: benefits[hold.fare]._id, fullName: benefits[hold.fare].fullName,
        docTail: benefits[hold.fare].docTail, validUntil: benefits[hold.fare].validUntil,
      } }),
      qrPayload: createQrPayload({ ticketId: String(ticketId), eventId: String(event._id), seatKey: hold.seatKey }),
    };
  });
  await Ticket.insertMany(tickets);
  const order = await Order.create({
    _id: orderId, user: user._id, event: event._id, tickets: tickets.map((t) => t._id),
    total, giftCard: card?._id, giftAmount, paidByCard: total - giftAmount, paymentRef,
  });

  await broadcast(event, { sold: tickets.map((t) => t.seatKey) });
  emitSale({ id: String(order._id), eventId: String(event._id), eventTitle: event.title, city: event.city, count: tickets.length, at: order.createdAt });
  return { order, tickets };
}

// ---------- Повернення квитка ----------
export async function refundTicket({ user, ticketId }) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket || String(ticket.user) !== String(user._id)) throw new HttpError(404, 'Квиток не знайдено');
  if (ticket.status !== 'active') throw new HttpError(400, 'Цей квиток уже використано або повернуто');
  const event = await Event.findById(ticket.event);
  const amount = refundAmount(ticket.price, event.date);
  if (amount === null) throw new HttpError(400, 'Повернення можливе не пізніше ніж за добу до події');

  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: 'active' },
    { status: 'refunded', refundedAt: new Date(), refundAmount: amount },
    { new: true }
  );
  if (!updated) throw new HttpError(400, 'Квиток уже повернуто');

  // Частина, сплачена сертифікатом, повертається на сертифікат, решта — на картку
  const { toGift, toCard } = splitRefund(amount, ticket.price, ticket.giftShare);
  if (toGift > 0) {
    const order = await Order.findById(ticket.order, { giftCard: 1 }).lean();
    await creditGiftCard(order?.giftCard, toGift, { order: ticket.order, note: `Повернення: ${event.title}` });
  }
  await SeatHold.deleteOne({ event: event._id, seatKey: ticket.seatKey, status: 'sold' });

  const orderTickets = await Ticket.find({ order: ticket.order }, { status: 1 }).lean();
  const allRefunded = orderTickets.every((t) => t.status === 'refunded');
  await Order.updateOne({ _id: ticket.order }, { status: allRefunded ? 'refunded' : 'partially_refunded' });

  await broadcast(event, { released: [ticket.seatKey] });
  return { ticket: updated, refundAmount: amount, toGiftCard: toGift, toCard };
}

// ---------- Фонове звільнення прострочених бронювань ----------
export async function releaseExpiredHolds() {
  const expired = await SeatHold.find({ status: 'held', expiresAt: { $lt: new Date() } }, { event: 1, seatKey: 1 }).lean();
  if (expired.length === 0) return 0;
  await SeatHold.deleteMany({ _id: { $in: expired.map((h) => h._id) } });
  const byEvent = new Map();
  for (const h of expired) {
    const k = String(h.event);
    if (!byEvent.has(k)) byEvent.set(k, []);
    byEvent.get(k).push(h.seatKey);
  }
  for (const [eventId, released] of byEvent) {
    const event = await Event.findById(eventId);
    if (event) await broadcast(event, { released });
  }
  return expired.length;
}

export { sectorCapacity, FARES };
