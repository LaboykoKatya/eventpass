// Тарифи квитків: повний і пільгові.
// Розмір знижки для кожної пільги організатор налаштовує для своєї події (0 — пільга вимкнена).
// На вході контролер перевіряє документ, що підтверджує право на пільгу.

export const FARES = {
  full: { label: 'Повний', short: 'Повний', doc: null },
  student: { label: 'Студентський', short: 'Студент', doc: 'студентський квиток' },
  pensioner: { label: 'Пенсійний', short: 'Пенсіонер', doc: 'пенсійне посвідчення' },
  military: { label: 'Для військових', short: 'Військовий', doc: 'військовий квиток або посвідчення УБД' },
};

export const DISCOUNT_FARES = ['student', 'pensioner', 'military'];
export const DEFAULT_DISCOUNTS = { student: 25, pensioner: 30, military: 50 };

// Ціна пільгового квитка:
//   P_fare = round( P_full · (1 − d / 100) / 10 ) · 10,  d — знижка у відсотках (0..90)
export function farePrice(fullPrice, discountPercent = 0) {
  const d = Math.min(Math.max(Number(discountPercent) || 0, 0), 90);
  if (d === 0 || fullPrice === 0) return fullPrice;
  return Math.round((fullPrice * (1 - d / 100)) / 10) * 10;
}

// Тарифи, доступні на події: повний + пільги з ненульовою знижкою
export function availableFares(event) {
  const discounts = { ...DEFAULT_DISCOUNTS, ...(event.discounts?.toObject?.() ?? event.discounts ?? {}) };
  return [
    { id: 'full', ...FARES.full, discount: 0 },
    ...DISCOUNT_FARES.filter((f) => discounts[f] > 0).map((f) => ({ id: f, ...FARES[f], discount: discounts[f] })),
  ];
}

// Перевірка налаштувань, які надіслав організатор
export function normalizeDiscounts(input) {
  const result = {};
  for (const f of DISCOUNT_FARES) {
    const v = Math.round(Number(input?.[f] ?? DEFAULT_DISCOUNTS[f]));
    if (Number.isNaN(v) || v < 0 || v > 90) throw new Error(`Знижка «${FARES[f].label}» має бути від 0 до 90 %`);
    result[f] = v;
  }
  return result;
}
