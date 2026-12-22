import { Router } from 'express';
import Order from '../models/Order.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth } from '../middleware/auth.js';
import { checkout } from '../services/booking.js';

const router = Router();

// POST /api/orders { eventId } — оплата (імітація) і випуск квитків на утримані місця
router.post('/', requireAuth, asyncHandler(async (req, res) => {
  if (!req.body?.eventId) throw new HttpError(400, 'Не вказано подію');
  const { order, tickets } = await checkout({ user: req.user, eventId: req.body.eventId, giftCode: req.body.giftCode });
  res.status(201).json({ order, tickets: tickets.map((t) => ({ id: String(t._id), seatLabel: t.seatLabel, sectorName: t.sectorName, price: t.price, fare: t.fare })) });
}));

// GET /api/orders/my — історія замовлень
router.get('/my', requireAuth, asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate('event', 'title date city venueName')
    .lean();
  res.json({ orders });
}));

export default router;
