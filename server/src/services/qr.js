import crypto from 'node:crypto';
import config from '../config/index.js';

// Формат вмісту QR-коду квитка:
//   EP1.<ticketId>.<eventId>.<seatKey>.<підпис>
// Підпис = HMAC-SHA256(секрет сервера, "ticketId|eventId|seatKey"), base64url, перші 32 символи.
// Без секрету неможливо згенерувати правильний підпис, тому підробити квиток не вийде,
// а зміна будь-якого поля (наприклад, номера місця) робить підпис недійсним.

const PREFIX = 'EP1';

function sign(ticketId, eventId, seatKey, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${ticketId}|${eventId}|${seatKey}`)
    .digest('base64url')
    .slice(0, 32);
}

export function createQrPayload({ ticketId, eventId, seatKey }, secret = config.qrSecret) {
  return [PREFIX, ticketId, eventId, seatKey, sign(ticketId, eventId, seatKey, secret)].join('.');
}

// Повертає { ok: true, ticketId, eventId, seatKey } або { ok: false, reason }
export function parseQrPayload(payload, secret = config.qrSecret) {
  const parts = String(payload || '').trim().split('.');
  if (parts.length !== 5 || parts[0] !== PREFIX) return { ok: false, reason: 'format' };
  const [, ticketId, eventId, seatKey, signature] = parts;
  const expected = sign(ticketId, eventId, seatKey, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  // Порівняння за сталий час захищає від атак за часом відповіді
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'signature' };
  return { ok: true, ticketId, eventId, seatKey };
}
