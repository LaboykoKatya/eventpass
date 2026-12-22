import { Router } from 'express';
import mongoose from 'mongoose';
import User, { ROLES } from '../models/User.js';
import Event, { EVENT_STATUSES } from '../models/Event.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { summaryStats } from '../services/stats.js';
import { toCards } from '../services/catalog.js';
import BenefitRequest, { BENEFIT_STATUSES } from '../models/BenefitRequest.js';
import { applyDecision } from '../services/benefits.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/summary', asyncHandler(async (req, res) => {
  const roles = await User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]);
  const benefitsPending = await BenefitRequest.countDocuments({ status: 'pending' });
  res.json({ ...(await summaryStats()), users: Object.fromEntries(roles.map((r) => [r._id, r.n])), benefitsPending });
}));

router.get('/users', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role && ROLES.includes(req.query.role)) filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json({ users: users.map((u) => u.toPublic()) });
}));

router.patch(
  '/users/:id',
  validateBody({ role: { type: 'string', oneOf: ROLES } }),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Користувача не знайдено');
    if (String(req.params.id) === String(req.user._id)) throw new HttpError(400, 'Не можна змінити власну роль чи заблокувати себе');
    const user = await User.findById(req.params.id);
    if (!user) throw new HttpError(404, 'Користувача не знайдено');
    if (req.body.role) user.role = req.body.role;
    if (typeof req.body.isBlocked === 'boolean') user.isBlocked = req.body.isBlocked;
    await user.save();
    res.json({ user: user.toPublic() });
  })
);

router.get('/events', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && EVENT_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const events = await Event.find(filter).sort({ createdAt: -1 }).populate('organizer', 'name email').lean();
  res.json({ events: await toCards(events) });
}));

// PATCH /api/admin/events/:id/moderate { decision: 'approve' | 'reject', reason }
router.patch(
  '/events/:id/moderate',
  validateBody({
    decision: { required: true, type: 'string', oneOf: ['approve', 'reject'] },
    reason: { type: 'string', max: 300, label: 'Причина' },
  }),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Подію не знайдено');
    const event = await Event.findById(req.params.id);
    if (!event) throw new HttpError(404, 'Подію не знайдено');
    if (event.status === 'cancelled') throw new HttpError(400, 'Подію скасовано організатором');
    if (req.body.decision === 'reject' && !req.body.reason) throw new HttpError(400, 'Вкажіть причину відхилення');
    event.status = req.body.decision === 'approve' ? 'published' : 'rejected';
    event.rejectReason = req.body.decision === 'reject' ? req.body.reason : '';
    await event.save();
    res.json({ event });
  })
);

// ---------- Перевірка пільг ----------

// GET /api/admin/benefits?status=pending
router.get('/benefits', asyncHandler(async (req, res) => {
  const status = BENEFIT_STATUSES.includes(req.query.status) ? req.query.status : 'pending';
  const list = await BenefitRequest.find({ status }).sort({ createdAt: status === 'pending' ? 1 : -1 }).limit(200)
    .populate('user', 'name email').populate('reviewedBy', 'name');
  const pending = await BenefitRequest.countDocuments({ status: 'pending' });
  res.json({
    pending,
    requests: list.map((r) => ({
      ...r.toPublic(),
      user: r.user && { id: String(r.user._id), name: r.user.name, email: r.user.email },
      reviewedBy: r.reviewedBy?.name,
    })),
  });
}));

// GET /api/admin/benefits/:id/document — фото документа (лише для адміністратора, без кешування)
router.get('/benefits/:id/document', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Заявку не знайдено');
  const r = await BenefitRequest.findById(req.params.id).select('+doc.data').lean();
  if (!r?.doc?.data) throw new HttpError(404, 'Фото документа вже видалено після розгляду заявки');
  const data = r.doc.data.buffer ? Buffer.from(r.doc.data.buffer) : r.doc.data;
  res.set({ 'Content-Type': r.doc.contentType, 'Cache-Control': 'no-store', 'Content-Length': data.length });
  res.send(data);
}));

// PATCH /api/admin/benefits/:id { decision: 'approve' | 'reject' | 'revoke', reason }
router.patch(
  '/benefits/:id',
  validateBody({
    decision: { required: true, type: 'string', oneOf: ['approve', 'reject', 'revoke'] },
    reason: { type: 'string', max: 300, label: 'Причина' },
  }),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Заявку не знайдено');
    const { decision, reason } = req.body;
    if (decision !== 'approve' && !reason) throw new HttpError(400, 'Вкажіть причину — покупець побачить її у своєму кабінеті');
    const from = decision === 'revoke' ? 'approved' : 'pending';
    const current = await BenefitRequest.findOne({ _id: req.params.id, status: from });
    const r = current && await applyDecision(current, decision, { reason, reviewedBy: req.user._id });
    if (!r) throw new HttpError(409, 'Заявку вже розглянуто');
    // Якщо рішення ШІ скасовано людиною, позначка «вирішив ШІ» більше не діє
    if (r.ai?.decided) await BenefitRequest.updateOne({ _id: r._id }, { $set: { 'ai.decided': false } });
    res.json({ request: r.toPublic() });
  })
);

export default router;
