import { Router } from 'express';
import User from '../models/User.js';
import config from '../config/index.js';
import { verifyGoogleToken, userFromGoogle } from '../services/google.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

// GET /api/auth/config — Client ID не є секретом, клієнту він потрібен для кнопки Google
router.get('/config', (req, res) => res.json({ googleClientId: config.googleClientId }));

// POST /api/auth/google { credential, role? } — вхід або реєстрація
router.post(
  '/google',
  validateBody({
    credential: { required: true, type: 'string', max: 4096 },
    role: { type: 'string', oneOf: ['buyer', 'organizer'], label: 'Роль' },
  }),
  asyncHandler(async (req, res) => {
    const profile = await verifyGoogleToken(req.body.credential);
    const user = await userFromGoogle(profile, req.body.role);
    if (user.isBlocked) throw new HttpError(403, 'Акаунт заблоковано адміністратором');
    res.json({ token: signToken(user), user: user.toPublic() });
  })
);

// POST /api/auth/register — реєстрація покупця або організатора
router.post(
  '/register',
  validateBody({
    name: { required: true, type: 'string', min: 2, max: 80, label: "Ім'я" },
    email: { required: true, type: 'email', label: 'E-mail' },
    password: { required: true, type: 'string', min: 6, max: 100, label: 'Пароль' },
    role: { type: 'string', oneOf: ['buyer', 'organizer'], label: 'Роль' },
    city: { type: 'string', max: 60, label: 'Місто' },
  }),
  asyncHandler(async (req, res) => {
    const { name, email, password, role = 'buyer', city = '' } = req.body;
    if (await User.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'Користувач з таким e-mail уже існує');
    const user = await User.create({ name, email, role, city, passwordHash: await User.hashPassword(password) });
    res.status(201).json({ token: signToken(user), user: user.toPublic() });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  validateBody({ email: { required: true, type: 'email' }, password: { required: true, type: 'string' } }),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
    if (!user || !(await user.checkPassword(req.body.password))) throw new HttpError(401, 'Невірний e-mail або пароль');
    if (user.isBlocked) throw new HttpError(403, 'Акаунт заблоковано адміністратором');
    res.json({ token: signToken(user), user: user.toPublic() });
  })
);

// GET /api/auth/me — поточний користувач за токеном
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toPublic() }));

// PATCH /api/auth/me — оновлення профілю
router.patch(
  '/me',
  requireAuth,
  validateBody({ name: { type: 'string', min: 2, max: 80 }, city: { type: 'string', max: 60 } }),
  asyncHandler(async (req, res) => {
    if (req.body.name) req.user.name = req.body.name;
    if (req.body.city !== undefined) req.user.city = req.body.city;
    await req.user.save();
    res.json({ user: req.user.toPublic() });
  })
);

export default router;
