import { OAuth2Client } from 'google-auth-library';
import config from '../config/index.js';
import User from '../models/User.js';
import { HttpError } from '../utils/http.js';

const client = new OAuth2Client();

// Перевіряє підпис, термін дії та отримувача ID-токена, виданого кнопкою Google
export async function verifyGoogleToken(credential) {
  if (!config.googleClientId) throw new HttpError(503, 'Вхід через Google не налаштовано');
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: config.googleClientId });
    return ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Не вдалося підтвердити вхід через Google');
  }
}

export async function userFromGoogle(profile, role = 'buyer') {
  const { sub, email, name, email_verified: verified, hd } = profile;
  if (!email || !verified) throw new HttpError(401, 'Google не підтвердив цей e-mail');

  const linked = await User.findOne({ googleId: sub });
  if (linked) return linked;

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    const display = (name || email.split('@')[0]).slice(0, 80);
    return User.create({ name: display, email, role, googleId: sub });
  }
  // Прив'язуємо до наявного акаунта лише там, де Google справді володіє поштою
  if (user.googleId || !(email.toLowerCase().endsWith('@gmail.com') || hd)) {
    throw new HttpError(409, 'Акаунт із цим e-mail уже є. Увійдіть за паролем');
  }
  // E-mail при реєстрації не перевірявся, тож старий пароль міг задати хтось інший — прибираємо його
  user.googleId = sub;
  user.passwordHash = undefined;
  await user.save();
  return user;
}
