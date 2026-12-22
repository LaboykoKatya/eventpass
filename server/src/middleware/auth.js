import jwt from 'jsonwebtoken';
import config from '../config/index.js';
import User from '../models/User.js';
import { HttpError, asyncHandler } from '../utils/http.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

async function userFromRequest(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub);
    return user && !user.isBlocked ? user : null;
  } catch {
    return null;
  }
}

// Обов'язкова автентифікація
export const requireAuth = asyncHandler(async (req, res, next) => {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, 'Увійдіть до системи');
  req.user = user;
  next();
});

// Необов'язкова: якщо токен є — визначаємо користувача, якщо ні — гість
export const optionalAuth = asyncHandler(async (req, res, next) => {
  req.user = await userFromRequest(req);
  next();
});

// Розмежування доступу за ролями. Адміністратор має доступ до всього.
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new HttpError(401, 'Увійдіть до системи'));
  if (req.user.role !== 'admin' && !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'Недостатньо прав для цієї дії'));
  }
  next();
};
