import { Router } from 'express';
import mongoose from 'mongoose';
import Event, { CATEGORIES } from '../models/Event.js';
import Ticket from '../models/Ticket.js';
import SeatHold from '../models/SeatHold.js';
import Order from '../models/Order.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { toCards, toCard } from '../services/catalog.js';
import { eventCapacity, validateSectors, layoutSignature } from '../services/layout.js';
import { currentPrices, holdSeats, releaseSeats, getCart, seatStatusMap, setFare, creditGiftCard } from '../services/booking.js';
import { availableFares, normalizeDiscounts } from '../services/fares.js';
import { recommend } from '../services/recommend.js';
import { eventStats, summaryStats } from '../services/stats.js';
import { emitSeatChanges } from '../socket.js';

const router = Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function loadEvent(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Подію не знайдено');
  const event = await Event.findById(id);
  if (!event) throw new HttpError(404, 'Подію не знайдено');
  return event;
}

const canManage = (user, event) => user && (user.role === 'admin' || String(event.organizer) === String(user._id));

// ---------- Афіша ----------

// GET /api/events — пошук і фільтрація опублікованих майбутніх подій
// ?q=&city=&category=&from=&to=&minPrice=&maxPrice=&sort=date|price|popular
router.get('/', asyncHandler(async (req, res) => {
  const { q, city, category, from, to, minPrice, maxPrice, sort = 'date' } = req.query;
  const filter = { status: 'published', date: { $gt: new Date() } };
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 60)), 'i');
    filter.$or = [{ title: rx }, { venueName: rx }, { tags: rx }];
  }
  if (city) filter.city = String(city);
  if (category && CATEGORIES.includes(category)) filter.category = category;
  if (from) filter.date.$gte = new Date(from);
  if (to) { const end = new Date(to); end.setHours(23, 59, 59, 999); filter.date.$lte = end; }

  let cards = await toCards(await Event.find(filter).sort({ date: 1 }).lean());
  if (minPrice) cards = cards.filter((c) => c.minPrice >= Number(minPrice));
  if (maxPrice) cards = cards.filter((c) => c.minPrice <= Number(maxPrice));
  if (sort === 'price') cards.sort((a, b) => a.minPrice - b.minPrice);
  if (sort === 'popular') cards.sort((a, b) => b.occupancy - a.occupancy);
  res.json({ events: cards, total: cards.length });
}));

// GET /api/events/meta — довідники для фільтрів
router.get('/meta', asyncHandler(async (req, res) => {
  const upcoming = { status: 'published', date: { $gt: new Date(), $lt: new Date(Date.now() + 31 * 86400e3) } };
  const cities = await Event.distinct('city', { status: 'published', date: { $gt: new Date() } });
  // Кількість подій за днями на місяць уперед — для стрічки днів на головній
  const dates = await Event.find(upcoming, { date: 1 }).lean();
  const days = {};
  for (const { date } of dates) {
    const key = new Date(date).toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' }); // РРРР-ММ-ДД за київським часом
    days[key] = (days[key] || 0) + 1;
  }
  res.json({ categories: CATEGORIES, cities: cities.sort((a, b) => a.localeCompare(b, 'uk')), days });
}));

// GET /api/events/activity/recent — останні покупки для живої стрічки на головній.
// Імена покупців не розкриваються: лише подія, місто і кількість квитків.
router.get('/activity/recent', asyncHandler(async (req, res) => {
  const orders = await Order.find({}, { event: 1, tickets: 1, createdAt: 1 })
    .sort({ createdAt: -1 }).limit(12).populate('event', 'title city status').lean();
  res.json({
    items: orders.filter((o) => o.event?.status === 'published').map((o) => ({
      id: String(o._id), eventId: String(o.event._id), eventTitle: o.event.title,
      city: o.event.city, count: o.tickets.length, at: o.createdAt,
    })),
  });
}));

// GET /api/events/stats/public — цифри платформи для головної сторінки
router.get('/stats/public', asyncHandler(async (req, res) => {
  const upcoming = { status: 'published', date: { $gt: new Date() } };
  const [events, cities, venues, ticketsSold] = await Promise.all([
    Event.countDocuments(upcoming),
    Event.distinct('city', upcoming),
    Event.distinct('venueName', upcoming),
    Ticket.countDocuments({ status: { $ne: 'refunded' } }),
  ]);
  res.json({ events, cities: cities.length, venues: venues.length, ticketsSold });
}));

// GET /api/events/recommended — персональні рекомендації (алгоритм у services/recommend.js)
router.get('/recommended', optionalAuth, asyncHandler(async (req, res) => {
  const upcoming = await Event.find({ status: 'published', date: { $gt: new Date() } }).lean();
  let history = [];
  let boughtIds = new Set();
  if (req.user) {
    const tickets = await Ticket.find({ user: req.user._id, status: { $ne: 'refunded' } }, { event: 1 }).lean();
    boughtIds = new Set(tickets.map((t) => String(t.event)));
    const events = await Event.find({ _id: { $in: [...boughtIds] } }, { category: 1, city: 1 }).lean();
    const byId = new Map(events.map((e) => [String(e._id), e]));
    history = tickets.map((t) => byId.get(String(t.event))).filter(Boolean);
  }
  const cards = (await toCards(upcoming)).filter((c) => !boughtIds.has(c.id));
  const ranked = recommend(history, cards, { userCity: req.user?.city, limit: Number(req.query.limit) || 4 });
  res.json({ events: ranked, personalized: history.length > 0 });
}));

// GET /api/events/mine — події організатора
router.get('/mine', requireAuth, requireRole('organizer'), asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' && req.query.all ? {} : { organizer: req.user._id };
  const events = await Event.find(filter).sort({ date: -1 }).lean();
  const cards = await toCards(events);
  const revenue = await Ticket.aggregate([
    { $match: { event: { $in: events.map((e) => e._id) }, status: { $ne: 'refunded' } } },
    { $group: { _id: '$event', revenue: { $sum: '$price' }, sold: { $sum: 1 } } },
  ]);
  const byId = new Map(revenue.map((r) => [String(r._id), r]));
  res.json({
    events: cards.map((c, i) => ({ ...c, rejectReason: events[i].rejectReason, revenue: byId.get(c.id)?.revenue || 0, sold: byId.get(c.id)?.sold || 0 })),
    summary: await summaryStats(filter),
  });
}));

// ---------- Окрема подія ----------

router.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  const event = await loadEvent(req.params.id);
  if (event.status !== 'published' && !canManage(req.user, event)) throw new HttpError(404, 'Подію не знайдено');
  const { prices, factors } = await currentPrices(event);
  const taken = await SeatHold.countDocuments({ event: event._id });
  res.json({
    event: { ...event.toObject(), id: String(event._id), capacity: eventCapacity(event), available: eventCapacity(event) - taken },
    prices,
    factors,
    fares: availableFares(event),
    canManage: canManage(req.user, event),
  });
}));

// GET /api/events/:id/seats — карта зайнятих місць
router.get('/:id/seats', optionalAuth, asyncHandler(async (req, res) => {
  const event = await loadEvent(req.params.id);
  res.json(await seatStatusMap(event._id, req.user?._id));
}));

// GET /api/events/:id/similar — схожі події (та сама категорія або місто)
router.get('/:id/similar', asyncHandler(async (req, res) => {
  const event = await loadEvent(req.params.id);
  const list = await Event.find({
    _id: { $ne: event._id }, status: 'published', date: { $gt: new Date() },
    $or: [{ category: event.category }, { city: event.city }],
  }).sort({ date: 1 }).limit(8).lean();
  const cards = await toCards(list);
  cards.sort((a, b) => (b.category === event.category) - (a.category === event.category));
  res.json({ events: cards.slice(0, 4) });
}));

// ---------- Бронювання ----------

router.get('/:id/cart', requireAuth, asyncHandler(async (req, res) => {
  res.json(await getCart({ user: req.user, eventId: req.params.id }));
}));

// POST /api/events/:id/hold  { seats: ["A:3:7", ...] }  або  { sectorId: "FAN", quantity: 2 }
router.post('/:id/hold', requireAuth, asyncHandler(async (req, res) => {
  const { seats, sectorId, quantity } = req.body || {};
  res.status(201).json(await holdSeats({ user: req.user, eventId: req.params.id, seats: seats || [], sectorId, quantity }));
}));

// DELETE /api/events/:id/hold  { seats?: [...] } — без seats звільняє весь кошик
// PATCH /api/events/:id/hold/fare  { seatKey, fare } — повний або пільговий тариф для місця в кошику
router.patch('/:id/hold/fare', requireAuth, asyncHandler(async (req, res) => {
  const { seatKey, fare } = req.body || {};
  if (!seatKey || !fare) throw new HttpError(400, 'Вкажіть місце і тариф');
  res.json(await setFare({ user: req.user, eventId: req.params.id, seatKey, fare }));
}));

router.delete('/:id/hold', requireAuth, asyncHandler(async (req, res) => {
  res.json(await releaseSeats({ user: req.user, eventId: req.params.id, seats: req.body?.seats }));
}));

// ---------- Керування подіями (організатор) ----------

const eventRules = {
  title: { required: true, type: 'string', min: 3, max: 120, label: 'Назва' },
  description: { type: 'string', max: 4000, label: 'Опис' },
  category: { required: true, type: 'string', oneOf: CATEGORIES, label: 'Категорія' },
  city: { required: true, type: 'string', min: 2, max: 60, label: 'Місто' },
  venueName: { required: true, type: 'string', min: 2, max: 120, label: 'Майданчик' },
  address: { type: 'string', max: 200, label: 'Адреса' },
  date: { required: true, type: 'string', label: 'Дата' },
  durationMin: { type: 'number', min: 15, max: 1440, label: 'Тривалість' },
  posterUrl: { type: 'string', max: 500, label: 'Постер' },
};

function pickEventFields(body) {
  const fields = ['title', 'description', 'category', 'city', 'venueName', 'address', 'date', 'durationMin', 'posterUrl', 'tags', 'sectors', 'discounts'];
  const data = {};
  for (const f of fields) if (body[f] !== undefined) data[f] = body[f];
  if (data.discounts) {
    try { data.discounts = normalizeDiscounts(data.discounts); } catch (e) { throw new HttpError(400, e.message); }
  }
  if (data.date) {
    data.date = new Date(data.date);
    if (Number.isNaN(data.date.getTime())) throw new HttpError(400, 'Некоректна дата');
  }
  // Постер: завантажене в систему зображення або зовнішнє посилання https
  if (data.posterUrl && !/^(https?:\/\/|\/api\/images\/[a-f0-9]{24}$)/.test(data.posterUrl)) {
    throw new HttpError(400, 'Постер: завантажте файл або вкажіть посилання, що починається з http(s)://');
  }
  if (data.sectors) {
    data.sectors = data.sectors.map((s) => ({
      id: String(s.id || '').trim(), name: String(s.name || '').trim(), kind: s.kind === 'standing' ? 'standing' : 'seated',
      color: /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : '#4F8BEB', basePrice: Number(s.basePrice),
      ...(s.kind === 'standing'
        ? { capacity: Number(s.capacity) }
        : { rows: Number(s.rows), seatsPerRow: Number(s.seatsPerRow), gaps: Array.isArray(s.gaps) ? s.gaps.map(String) : [] }),
    }));
    const errors = validateSectors(data.sectors);
    if (errors.length) throw new HttpError(400, errors[0], errors);
  }
  return data;
}

router.post('/', requireAuth, requireRole('organizer'), validateBody(eventRules), asyncHandler(async (req, res) => {
  const data = pickEventFields(req.body);
  if (!data.sectors) throw new HttpError(400, 'Додайте хоча б один сектор');
  if (data.date <= new Date()) throw new HttpError(400, 'Дата події має бути в майбутньому');
  const event = await Event.create({ ...data, organizer: req.user._id, status: req.body.asDraft ? 'draft' : 'pending' });
  res.status(201).json({ event });
}));

router.put('/:id', requireAuth, requireRole('organizer'), validateBody(eventRules), asyncHandler(async (req, res) => {
  const event = await loadEvent(req.params.id);
  if (!canManage(req.user, event)) throw new HttpError(403, 'Це не ваша подія');
  if (event.status === 'cancelled') throw new HttpError(400, 'Скасовану подію редагувати не можна');
  const data = pickEventFields(req.body);
  const hasSales = await SeatHold.exists({ event: event._id });
  if (hasSales && data.sectors && layoutSignature(data.sectors) !== layoutSignature(event.sectors)) {
    throw new HttpError(400, 'Кількість і розташування місць не можна змінити після початку продажу');
  }
  // Новий постер — підпис автора попереднього фото більше не актуальний
  if (data.posterUrl !== undefined && data.posterUrl !== event.posterUrl) data.posterCredit = { author: '', url: '' };
  Object.assign(event, data);
  // Після відхилення або з чернетки подія знову йде на модерацію
  if (['rejected', 'draft'].includes(event.status) && !req.body.asDraft) { event.status = 'pending'; event.rejectReason = ''; }
  await event.save();
  res.json({ event });
}));

// POST /api/events/:id/cancel — скасування події з автоматичним поверненням 100 % вартості квитків
router.post('/:id/cancel', requireAuth, requireRole('organizer'), asyncHandler(async (req, res) => {
  const event = await loadEvent(req.params.id);
  if (!canManage(req.user, event)) throw new HttpError(403, 'Це не ваша подія');
  if (event.status === 'cancelled') throw new HttpError(400, 'Подію вже скасовано');
  event.status = 'cancelled';
  await event.save();
  const active = await Ticket.find({ event: event._id, status: 'active' });
  const orders = new Map((await Order.find({ event: event._id }, { giftCard: 1 }).lean()).map((o) => [String(o._id), o]));
  for (const t of active) {
    t.status = 'refunded'; t.refundedAt = new Date(); t.refundAmount = t.price;
    await t.save();
    // Частина, сплачена сертифікатом, повертається на сертифікат
    if (t.giftShare > 0) {
      await creditGiftCard(orders.get(String(t.order))?.giftCard, t.giftShare, { order: t.order, note: `Скасовано: ${event.title}` });
    }
  }
  await Order.updateMany({ event: event._id }, { status: 'refunded' });
  await SeatHold.deleteMany({ event: event._id });
  emitSeatChanges(event._id, { cancelled: true });
  res.json({ event, refundedTickets: active.length });
}));

router.get('/:id/stats', requireAuth, requireRole('organizer'), asyncHandler(async (req, res) => {
  const event = await loadEvent(req.params.id);
  if (!canManage(req.user, event)) throw new HttpError(403, 'Це не ваша подія');
  res.json({ event: toCard(event.toObject(), 0), stats: await eventStats(event, { days: Number(req.query.days) || 30 }) });
}));

export default router;
