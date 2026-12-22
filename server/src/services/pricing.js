// Динамічне ціноутворення.
//
//   P = ⌈ P_base · K_early(d) · K_demand(o) / 10 ⌉ · 10
//
// де P_base — базова ціна сектора, d — днів до події, o — заповненість залу (0..1).
//
// K_early(d)  = 0.85, якщо d ≥ 30     (рання покупка, −15 %)
//               0.95, якщо 14 ≤ d < 30 (−5 %)
//               1.00, якщо d < 14
//
// K_demand(o) = 1 + α · max(0, o − o₀) / (1 − o₀),  α = 0.3, o₀ = 0.5
//               (після заповнення половини залу ціна лінійно зростає до +30 % при повному залі)

export const PRICING = { alpha: 0.3, threshold: 0.5, roundTo: 10 };

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysUntil(date, now = new Date()) {
  return (new Date(date).getTime() - now.getTime()) / DAY_MS;
}

export function earlyFactor(days) {
  if (days >= 30) return 0.85;
  if (days >= 14) return 0.95;
  return 1;
}

export function demandFactor(occupancy) {
  const { alpha, threshold } = PRICING;
  const o = Math.min(Math.max(occupancy, 0), 1);
  return 1 + (alpha * Math.max(0, o - threshold)) / (1 - threshold);
}

export function dynamicPrice(basePrice, { days, occupancy }) {
  if (basePrice === 0) return 0;
  const raw = basePrice * earlyFactor(days) * demandFactor(occupancy);
  return Math.ceil(raw / PRICING.roundTo) * PRICING.roundTo;
}

// Ціни для всіх секторів події з поясненням коефіцієнтів (показуються покупцю)
export function priceTable(event, occupancy, now = new Date()) {
  const days = daysUntil(event.date, now);
  const kEarly = earlyFactor(days);
  const kDemand = demandFactor(occupancy);
  const prices = {};
  for (const s of event.sectors) prices[s.id] = dynamicPrice(s.basePrice, { days, occupancy });
  return { prices, factors: { early: kEarly, demand: Number(kDemand.toFixed(3)), occupancy, days: Math.floor(days) } };
}

// Політика повернення:
//   ≥ 7 днів до події  → 100 % вартості
//   1–7 днів           → 80 %
//   < 24 годин         → повернення неможливе
export function refundAmount(price, eventDate, now = new Date()) {
  const days = daysUntil(eventDate, now);
  if (days < 1) return null;
  const share = days >= 7 ? 1 : 0.8;
  return Math.round(price * share);
}
