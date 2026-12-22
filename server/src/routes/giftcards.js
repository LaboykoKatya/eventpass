import crypto from 'node:crypto';
import { Router } from 'express';
import GiftCard, { GIFT_DESIGNS } from '../models/GiftCard.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { GIFT, generateGiftCode, normalizeGiftCode, validateGiftAmount } from '../services/giftcards.js';

const router = Router();
const DUPLICATE_KEY = 11000;

// GET /api/giftcards/options — номінали та обмеження для форми покупки
router.get('/options', (req, res) => {
  res.json({ presets: [500, 1000, 2000, 3000], ...GIFT, designs: GIFT_DESIGNS });
});

// POST /api/giftcards — купівля сертифіката (оплата імітується)
router.post(
  '/',
  requireAuth,
  validateBody({
    amount: { required: true, type: 'number', label: 'Сума' },
    recipientName: { type: 'string', max: 60, label: "Ім'я отримувача" },
    message: { type: 'string', max: 200, label: 'Побажання' },
    design: { type: 'string', oneOf: GIFT_DESIGNS, label: 'Дизайн' },
  }),
  asyncHandler(async (req, res) => {
    const err = validateGiftAmount(req.body.amount);
    if (err) throw new HttpError(400, err);
    const amount = Number(req.body.amount);
    const paymentRef = 'PAY-' + crypto.randomBytes(5).toString('hex').toUpperCase();
    // Колізія коду малоймовірна, але унікальний індекс її перехопить — тоді генеруємо інший код
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const card = await GiftCard.create({
          code: generateGiftCode(), amount, balance: amount, buyer: req.user._id,
          recipientName: req.body.recipientName || '', message: req.body.message || '', design: req.body.design || 'stage',
          paymentRef, expiresAt: new Date(Date.now() + GIFT.validDays * 86400e3),
          history: [{ kind: 'purchase', amount, note: 'Купівля сертифіката' }],
        });
        return res.status(201).json({ giftCard: card.toPublic() });
      } catch (e) {
        if (e.code !== DUPLICATE_KEY) throw e;
      }
    }
    throw new HttpError(500, 'Не вдалося створити сертифікат, спробуйте ще раз');
  })
);

// GET /api/giftcards/my — сертифікати, які купив користувач
router.get('/my', requireAuth, asyncHandler(async (req, res) => {
  const cards = await GiftCard.find({ buyer: req.user._id }).sort({ createdAt: -1 });
  res.json({ giftCards: cards.map((c) => c.toPublic()) });
}));

// GET /api/giftcards/check/:code — залишок за кодом (перед застосуванням у кошику).
// Хто завгодно з кодом може ним розрахуватися, але бачить лише залишок і термін, без історії й імені покупця.
router.get('/check/:code', requireAuth, asyncHandler(async (req, res) => {
  const code = normalizeGiftCode(req.params.code);
  if (!code) throw new HttpError(400, 'Код має вигляд EP-XXXX-XXXX');
  const card = await GiftCard.findOne({ code });
  if (!card) throw new HttpError(404, 'Сертифікат з таким кодом не знайдено');
  const pub = card.toPublic(false);
  res.json({ giftCard: { code, balance: pub.balance, amount: pub.amount, expiresAt: pub.expiresAt, status: pub.status, design: pub.design } });
}));

export default router;
