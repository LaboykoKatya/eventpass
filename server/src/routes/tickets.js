import { Router } from 'express';
import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import Event from '../models/Event.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { refundTicket } from '../services/booking.js';
import { refundAmount } from '../services/pricing.js';
import { verifyTicket } from '../services/verify.js';

const router = Router();
const EVENT_FIELDS = 'title date city venueName address category posterUrl status';

function withRefundInfo(t) {
  const amount = t.status === 'active' && t.event ? refundAmount(t.price, t.event.date) : null;
  return { ...t, id: String(t._id), refundable: amount !== null, refundQuote: amount };
}

// GET /api/tickets/my — усі квитки користувача
router.get('/my', requireAuth, asyncHandler(async (req, res) => {
  const tickets = await Ticket.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('event', EVENT_FIELDS).lean();
  res.json({ tickets: tickets.map(withRefundInfo) });
}));

// ---------- Контролер ----------

// GET /api/tickets/controller/events — події, на яких можна перевіряти квитки (від −12 год до +30 днів)
router.get('/controller/events', requireAuth, requireRole('controller', 'organizer'), asyncHandler(async (req, res) => {
  const now = Date.now();
  const filter = { status: 'published', date: { $gte: new Date(now - 12 * 3600e3), $lte: new Date(now + 30 * 86400e3) } };
  if (req.user.role === 'organizer') filter.organizer = req.user._id;
  const events = await Event.find(filter, 'title date venueName city').sort({ date: 1 }).lean();
  const counts = await Ticket.aggregate([
    { $match: { event: { $in: events.map((e) => e._id) }, status: { $in: ['active', 'used'] } } },
    { $group: { _id: { event: '$event', status: '$status' }, n: { $sum: 1 } } },
  ]);
  res.json({
    events: events.map((e) => {
      const used = counts.find((c) => String(c._id.event) === String(e._id) && c._id.status === 'used')?.n || 0;
      const active = counts.find((c) => String(c._id.event) === String(e._id) && c._id.status === 'active')?.n || 0;
      return { id: String(e._id), title: e.title, date: e.date, venueName: e.venueName, city: e.city, checkedIn: used, total: used + active };
    }),
  });
}));

// POST /api/tickets/verify { payload, eventId } — перевірка QR-коду на вході
router.post('/verify', requireAuth, requireRole('controller', 'organizer'), asyncHandler(async (req, res) => {
  const { payload, eventId } = req.body || {};
  if (!payload) throw new HttpError(400, 'Порожній QR-код');
  res.json(await verifyTicket({ payload, eventId, controllerId: req.user._id }));
}));

// ---------- Окремий квиток ----------

router.get('/:id', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Квиток не знайдено');
  const ticket = await Ticket.findById(req.params.id).populate('event', EVENT_FIELDS).populate('user', 'name email').lean();
  if (!ticket || (String(ticket.user._id) !== String(req.user._id) && req.user.role !== 'admin')) {
    throw new HttpError(404, 'Квиток не знайдено');
  }
  res.json({ ticket: withRefundInfo(ticket) });
}));

// POST /api/tickets/:id/refund — повернення за політикою (100 % / 80 % / неможливо)
router.post('/:id/refund', requireAuth, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Квиток не знайдено');
  res.json(await refundTicket({ user: req.user, ticketId: req.params.id }));
}));

export default router;
