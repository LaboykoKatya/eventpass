import { Router } from 'express';
import mongoose from 'mongoose';
import BenefitRequest, { BENEFIT_CATEGORIES } from '../models/BenefitRequest.js';
import { MAX_IMAGE_BYTES, detectImageType } from '../models/Image.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { activeBenefits, applyDecision, normalizeDocTail, VALID_MONTHS } from '../services/benefits.js';
import { aiEnabled, checkDocument } from '../services/aiCheck.js';
import { FARES } from '../services/fares.js';

const AI_CHECKS_PER_DAY = 3; // далі — лише адміністратор, щоб не підбирати фото і не витрачати ліміт API

const router = Router();
router.use(requireAuth);

// GET /api/benefits/my — мої заявки та чинні пільги
router.get('/my', asyncHandler(async (req, res) => {
  const requests = await BenefitRequest.find({ user: req.user._id }).sort({ createdAt: -1 });
  const active = await activeBenefits(req.user._id);
  res.json({
    aiEnabled: aiEnabled(),
    requests: requests.map((r) => r.toPublic()),
    active: Object.fromEntries(Object.entries(active).map(([k, r]) => [k, { validUntil: r.validUntil, fullName: r.fullName }])),
    categories: BENEFIT_CATEGORIES.map((id) => ({ id, label: FARES[id].label, doc: FARES[id].doc, validMonths: VALID_MONTHS[id] })),
  });
}));

// POST /api/benefits { category, fullName, docNumber, image: 'data:image/webp;base64,...' }
// Фото передається як data URL: клієнт попередньо стискає його до ~1600 px у WebP
router.post(
  '/',
  validateBody({
    category: { required: true, type: 'string', oneOf: BENEFIT_CATEGORIES, label: 'Пільга' },
    fullName: { required: true, type: 'string', min: 5, max: 100, label: 'ПІБ' },
    docNumber: { required: true, type: 'string', min: 4, max: 30, label: 'Номер документа' },
    image: { required: true, type: 'string', label: 'Фото документа' },
  }),
  asyncHandler(async (req, res) => {
    const { category, fullName, docNumber, image } = req.body;
    const docTail = normalizeDocTail(docNumber);
    if (!docTail) throw new HttpError(400, 'Номер документа має містити щонайменше 4 цифри або літери');

    const match = /^data:image\/[a-z]+;base64,(.+)$/.exec(image);
    if (!match) throw new HttpError(400, 'Фото документа має бути зображенням');
    const buf = Buffer.from(match[1], 'base64');
    if (buf.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'Фото завелике: максимум 2 МБ');
    const type = detectImageType(buf); // тип за вмістом файлу, а не за підписом
    if (!type) throw new HttpError(400, 'Підтримуються лише зображення JPEG, PNG або WebP');

    if ((await activeBenefits(req.user._id))[category]) throw new HttpError(409, 'Цю пільгу вже підтверджено');
    if (await BenefitRequest.exists({ user: req.user._id, category, status: 'pending' })) {
      throw new HttpError(409, 'Заявка на цю пільгу вже на розгляді');
    }
    try {
      const request = await BenefitRequest.create({
        user: req.user._id, category, fullName, docTail,
        doc: { data: buf, contentType: type, size: buf.length },
      });
      // Повний номер документа не зберігається — лише останні 4 символи
      const result = await reviewByAI(request, buf, type);
      res.status(201).json({ request: result.toPublic() });
    } catch (err) {
      if (err.code === 11000) throw new HttpError(409, 'Заявка на цю пільгу вже на розгляді');
      throw err;
    }
  })
);

// Автоматична перевірка щойно поданої заявки
async function reviewByAI(request, buf, type) {
  if (!aiEnabled()) return request;
  const recent = await BenefitRequest.countDocuments({ user: request.user, createdAt: { $gt: new Date(Date.now() - 86400e3) } });
  const check = recent > AI_CHECKS_PER_DAY
    ? { verdict: 'manual', reason: 'Забагато спроб за добу' }
    : await checkDocument(buf, type, request);
  const ai = { verdict: check.verdict, reason: check.reason, decided: check.verdict !== 'manual' };
  if (check.verdict === 'manual') {
    await BenefitRequest.updateOne({ _id: request._id, status: 'pending' }, { $set: { ai } });
  } else {
    await applyDecision(request, check.verdict, { reason: check.reason, expiresAt: check.expiresAt, ai });
  }
  return (await BenefitRequest.findById(request._id)) ?? request;
}

// DELETE /api/benefits/:id — відкликати власну заявку, поки її не розглянули
router.delete('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Заявку не знайдено');
  const r = await BenefitRequest.findOneAndDelete({ _id: req.params.id, user: req.user._id, status: 'pending' });
  if (!r) throw new HttpError(404, 'Заявку не знайдено або її вже розглянуто');
  res.json({ ok: true });
}));

export default router;
