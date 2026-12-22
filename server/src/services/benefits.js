import BenefitRequest from '../models/BenefitRequest.js';

// Алгоритм перевірки права на пільгу.
//
// 1. Покупець подає заявку: категорія, ПІБ як у документі, останні 4 символи номера, фото документа.
// 2. Адміністратор звіряє фото з ПІБ і категорією → «підтверджено» або «відхилено» з причиною.
//    Фото документа після рішення видаляється (мінімізація персональних даних).
// 3. Підтвердження діє обмежений час (студентський квиток продовжують щороку,
//    пенсійне посвідчення — безстрокове, але дані перевіряються раз на 3 роки).
// 4. Пільговий тариф можна обрати лише з чинним підтвердженням; сервер перевіряє це двічі —
//    під час вибору тарифу і під час оплати (на випадок, якщо підтвердження за цей час скасували).
// 5. На вході контролер бачить ПІБ і останні цифри документа, підтвердженого онлайн, і звіряє їх.

export const VALID_MONTHS = { student: 12, pensioner: 36, military: 12 };

export function computeValidUntil(category, from = new Date()) {
  const d = new Date(from);
  d.setMonth(d.getMonth() + (VALID_MONTHS[category] ?? 12));
  return d;
}

export function isBenefitActive(req, now = new Date()) {
  return Boolean(req && req.status === 'approved' && req.validUntil && new Date(req.validUntil) > now);
}

// Чинні підтверджені пільги користувача: { student: заявка, ... }
export async function activeBenefits(userId) {
  const list = await BenefitRequest.find({ user: userId, status: 'approved', validUntil: { $gt: new Date() } })
    .sort({ reviewedAt: -1 }).lean();
  const map = {};
  for (const r of list) if (!map[r.category]) map[r.category] = r;
  return map;
}

// Рішення щодо заявки (від адміністратора чи ШІ). Фото документа видаляється одразу.
// Умова status = from: одну заявку не можна розглянути двічі. Повертає null, якщо її вже розглянуто.
export async function applyDecision(current, decision, { reason = '', reviewedBy, expiresAt, ai } = {}) {
  const from = decision === 'revoke' ? 'approved' : 'pending';
  const now = new Date();
  let update;
  if (decision === 'approve') {
    const limit = computeValidUntil(current.category, now);
    // Пільга не може діяти довше, ніж сам документ
    update = { status: 'approved', validUntil: expiresAt && expiresAt < limit ? expiresAt : limit, reason: '' };
  } else {
    update = { status: decision === 'reject' ? 'rejected' : 'revoked', reason };
  }
  const { modifiedCount } = await BenefitRequest.updateOne(
    { _id: current._id, status: from },
    { $set: { ...update, reviewedBy, reviewedAt: now, ...(ai && { ai }) }, $unset: { doc: 1 } }
  );
  if (modifiedCount !== 1) return null;
  if (decision === 'approve') {
    // Попереднє підтвердження тієї ж пільги замінюється новим
    await BenefitRequest.updateMany(
      { _id: { $ne: current._id }, user: current.user, category: current.category, status: 'approved' },
      { $set: { status: 'revoked', reason: 'Замінено новим підтвердженням' } }
    );
  }
  return BenefitRequest.findById(current._id);
}

// Перевірка формату «останніх 4 символів» номера документа (цифри або літери)
export function normalizeDocTail(value) {
  const tail = String(value ?? '').toUpperCase().replace(/[^0-9A-ZА-ЯІЇЄҐ]/g, '').slice(-4);
  return tail.length === 4 ? tail : null;
}
