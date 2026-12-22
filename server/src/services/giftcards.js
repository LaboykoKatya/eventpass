import crypto from 'node:crypto';

// ---------- Подарункові сертифікати: чисті функції (без БД) ----------

// Алфавіт без символів, які легко сплутати: 0/O, 1/I/L
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const GIFT = { min: 200, max: 10000, step: 50, validDays: 365 };

// Код сертифіката виду EP-7KQ4-M2XD: 8 випадкових символів з 31 → 31^8 ≈ 8,5·10^11 варіантів.
// Використовується криптографічний генератор, тож код неможливо вгадати.
export function generateGiftCode() {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `EP-${s.slice(0, 4)}-${s.slice(4)}`;
}

// Нормалізація коду, який ввів користувач: регістр, пробіли, дефіси
export function normalizeGiftCode(input) {
  const raw = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = raw.startsWith('EP') ? raw.slice(2) : raw;
  if (body.length !== 8 || [...body].some((c) => !ALPHABET.includes(c))) return null;
  return `EP-${body.slice(0, 4)}-${body.slice(4)}`;
}

export function validateGiftAmount(amount) {
  const a = Number(amount);
  if (!Number.isInteger(a) || a < GIFT.min || a > GIFT.max || a % GIFT.step !== 0) {
    return `Сума сертифіката — від ${GIFT.min} до ${GIFT.max} грн, кратна ${GIFT.step}`;
  }
  return null;
}

// Скільки списати з сертифіката: не більше залишку і не більше суми замовлення
export const giftCharge = (balance, total) => Math.max(0, Math.min(balance, total));

// Розподіл суми, списаної з сертифіката, між квитками пропорційно їхнім цінам
// методом найбільших залишків — так сума частин завжди точно дорівнює загальній.
//   частка_i = ⌊S · p_i / Σp⌋, а решту гривень віддаємо квиткам з найбільшими дробовими залишками.
export function splitProportionally(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0 || total === 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const parts = exact.map(Math.floor);
  let rest = total - parts.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac)
    .forEach(({ i }) => { if (rest > 0) { parts[i] += 1; rest -= 1; } });
  return parts;
}

// Повернення квитка, частково оплаченого сертифікатом:
// сума повернення ділиться між сертифікатом і карткою в тій самій пропорції, у якій квиток оплачувався.
export function splitRefund(refundTotal, price, giftShare) {
  if (!giftShare || price === 0) return { toGift: 0, toCard: refundTotal };
  const toGift = Math.round((refundTotal * giftShare) / price);
  return { toGift, toCard: refundTotal - toGift };
}
