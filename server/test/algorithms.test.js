// Модульні тести алгоритмів (запуск: npm test). БД не потрібна.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { earlyFactor, demandFactor, dynamicPrice, refundAmount } from '../src/services/pricing.js';
import { createQrPayload, parseQrPayload } from '../src/services/qr.js';
import { recommend } from '../src/services/recommend.js';
import { isValidSeat, sectorCapacity, eventCapacity, validateSectors, seatLabel } from '../src/services/layout.js';
import { plural } from '../src/middleware/validate.js';

const DAY = 86400e3;
const event = {
  date: new Date(Date.now() + 10 * DAY),
  sectors: [
    { id: 'P', name: 'Партер', kind: 'seated', basePrice: 500, rows: 10, seatsPerRow: 20, gaps: ['1-1'] },
    { id: 'FAN', name: 'Фан-зона', kind: 'standing', basePrice: 300, capacity: 100 },
  ],
};

describe('Динамічне ціноутворення', () => {
  test('знижка за ранню купівлю', () => {
    assert.equal(earlyFactor(45), 0.85);
    assert.equal(earlyFactor(30), 0.85);
    assert.equal(earlyFactor(20), 0.95);
    assert.equal(earlyFactor(3), 1);
  });
  test('коефіцієнт попиту зростає після 50 % заповненості', () => {
    assert.equal(demandFactor(0.2), 1);
    assert.equal(demandFactor(0.5), 1);
    assert.equal(demandFactor(0.75), 1.15);
    assert.equal(demandFactor(1), 1.3);
    assert.equal(demandFactor(1.5), 1.3, 'заповненість обмежується 100 %');
  });
  test('ціна округлюється вгору до 10 грн', () => {
    assert.equal(dynamicPrice(1000, { days: 40, occupancy: 0.1 }), 850);
    assert.equal(dynamicPrice(1000, { days: 5, occupancy: 1 }), 1300);
    assert.equal(dynamicPrice(333, { days: 5, occupancy: 0 }), 340);
    assert.equal(dynamicPrice(0, { days: 5, occupancy: 1 }), 0, 'безкоштовні події лишаються безкоштовними');
  });
});

describe('Політика повернення', () => {
  test('100 % за тиждень і більше', () => assert.equal(refundAmount(1000, new Date(Date.now() + 10 * DAY)), 1000));
  test('80 % за 1–7 днів', () => assert.equal(refundAmount(1000, new Date(Date.now() + 3 * DAY)), 800));
  test('неможливо менше ніж за добу', () => assert.equal(refundAmount(1000, new Date(Date.now() + 3600e3)), null));
});

describe('Захищений QR-код', () => {
  const data = { ticketId: 'a1', eventId: 'e1', seatKey: 'P:3:7' };
  const secret = 'test-secret';
  test('правильний QR розпізнається', () => {
    const parsed = parseQrPayload(createQrPayload(data, secret), secret);
    assert.deepEqual(parsed, { ok: true, ...data });
  });
  test('зміна місця робить підпис недійсним', () => {
    const forged = createQrPayload(data, secret).replace('P:3:7', 'P:1:1');
    assert.equal(parseQrPayload(forged, secret).reason, 'signature');
  });
  test('підпис іншим ключем не приймається', () => {
    assert.equal(parseQrPayload(createQrPayload(data, 'other'), secret).ok, false);
  });
  test('довільний текст відхиляється', () => {
    assert.equal(parseQrPayload('https://example.com', secret).reason, 'format');
  });
});

describe('Схема залу', () => {
  test('місткість з урахуванням проходів', () => {
    assert.equal(sectorCapacity(event.sectors[0]), 199);
    assert.equal(eventCapacity(event), 299);
  });
  test('перевірка існування місця', () => {
    assert.equal(isValidSeat(event, 'P:2:5'), true);
    assert.equal(isValidSeat(event, 'P:1:1'), false, 'місце-прохід');
    assert.equal(isValidSeat(event, 'P:11:1'), false, 'немає такого ряду');
    assert.equal(isValidSeat(event, 'FAN:GA:100'), true);
    assert.equal(isValidSeat(event, 'FAN:GA:101'), false);
    assert.equal(isValidSeat(event, 'X:1:1'), false);
  });
  test('підписи місць', () => {
    assert.equal(seatLabel(event, 'P:4:12'), 'Ряд 4, місце 12');
    assert.equal(seatLabel(event, 'FAN:GA:3'), 'Фан-зона');
  });
  test('валідація секторів організатора', () => {
    assert.deepEqual(validateSectors(event.sectors), []);
    assert.equal(validateSectors([]).length, 1);
    assert.ok(validateSectors([{ ...event.sectors[0] }, { ...event.sectors[0] }]).some((e) => e.includes('повторюється')));
    assert.ok(validateSectors([{ id: 'A', name: 'A', basePrice: 100, rows: 99, seatsPerRow: 10 }]).length > 0);
  });
});

describe('Рекомендації', () => {
  const candidates = [
    { id: '1', category: 'concert', city: 'Львів', occupancy: 0.2 },
    { id: '2', category: 'standup', city: 'Київ', occupancy: 0.9 },
    { id: '3', category: 'concert', city: 'Київ', occupancy: 0.5 },
    { id: '4', category: 'theatre', city: 'Львів', occupancy: 0.1 },
  ];
  test('пріоритет улюбленої категорії та міста', () => {
    const history = [{ category: 'concert', city: 'Львів' }, { category: 'concert', city: 'Львів' }, { category: 'theatre', city: 'Київ' }];
    const ids = recommend(history, candidates, { limit: 4 }).map((r) => r.id);
    assert.equal(ids[0], '1');
  });
  test('холодний старт: популярність і місто користувача', () => {
    const top = recommend([], candidates, { userCity: 'Київ', limit: 1 });
    assert.equal(top[0].id, '2');
  });
  test('порожній список кандидатів', () => assert.deepEqual(recommend([], []), []));
});

describe('Узгодження числівників', () => {
  test('символ / символи / символів', () => {
    assert.equal(plural(1, 'a', 'b', 'c'), 'a');
    assert.equal(plural(3, 'a', 'b', 'c'), 'b');
    assert.equal(plural(11, 'a', 'b', 'c'), 'c');
    assert.equal(plural(22, 'a', 'b', 'c'), 'b');
    assert.equal(plural(25, 'a', 'b', 'c'), 'c');
  });
});

describe('Перевірка формату зображення за вмістом файлу', async () => {
  const { detectImageType } = await import('../src/models/Image.js');
  test('JPEG, PNG і WebP розпізнаються', () => {
    assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
    assert.equal(detectImageType(Buffer.concat([Buffer.from([0x89]), Buffer.from('PNG\r\n\x1a\n\0\0\0\0')])), 'image/png');
    assert.equal(detectImageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ')), 'image/webp');
  });
  test('файл з кодом під виглядом картинки відхиляється', () => {
    assert.equal(detectImageType(Buffer.from('<?php echo "hacked"; ?>')), null);
    assert.equal(detectImageType(Buffer.from('short')), null);
  });
});

describe('Пільгові тарифи', async () => {
  const { farePrice, availableFares, normalizeDiscounts } = await import('../src/services/fares.js');
  test('ціна зі знижкою округлюється до 10 грн', () => {
    assert.equal(farePrice(1000, 25), 750);
    assert.equal(farePrice(660, 30), 460);
    assert.equal(farePrice(450, 50), 230);
    assert.equal(farePrice(500, 0), 500);
  });
  test('знижка обмежена 90 %', () => assert.equal(farePrice(1000, 150), 100));
  test('вимкнена пільга не пропонується', () => {
    const ids = availableFares({ discounts: { student: 20, pensioner: 0, military: 40 } }).map((f) => f.id);
    assert.deepEqual(ids, ['full', 'student', 'military']);
  });
  test('некоректна знижка відхиляється', () => assert.throws(() => normalizeDiscounts({ student: 95 })));
});

describe('Подарункові сертифікати', async () => {
  const g = await import('../src/services/giftcards.js');
  test('код має формат EP-XXXX-XXXX без схожих символів', () => {
    for (let i = 0; i < 200; i++) assert.match(g.generateGiftCode(), /^EP-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });
  test('введений код нормалізується', () => {
    assert.equal(g.normalizeGiftCode(' ep-7kq4 m2xd '), 'EP-7KQ4-M2XD');
    assert.equal(g.normalizeGiftCode('7KQ4M2XD'), 'EP-7KQ4-M2XD');
    assert.equal(g.normalizeGiftCode('EP-0000-1111'), null, 'символи 0 і 1 не використовуються');
  });
  test('списується не більше залишку і не більше суми', () => {
    assert.equal(g.giftCharge(650, 1200), 650);
    assert.equal(g.giftCharge(2000, 1200), 1200);
  });
  test('розподіл між квитками дає точну суму', () => {
    const parts = g.splitProportionally(1000, [450, 450, 300]);
    assert.equal(parts.reduce((a, b) => a + b, 0), 1000);
    assert.deepEqual(parts, [375, 375, 250]);
    assert.equal(g.splitProportionally(100, [1, 1, 1]).reduce((a, b) => a + b, 0), 100);
  });
  test('повернення ділиться між сертифікатом і карткою', () => {
    assert.deepEqual(g.splitRefund(800, 1000, 500), { toGift: 400, toCard: 400 });
    assert.deepEqual(g.splitRefund(800, 1000, 0), { toGift: 0, toCard: 800 });
  });
  test('перевірка номіналу', () => {
    assert.equal(g.validateGiftAmount(1000), null);
    assert.ok(g.validateGiftAmount(125));
    assert.ok(g.validateGiftAmount(50000));
  });
});

describe('Перевірка пільг', async () => {
  const b = await import('../src/services/benefits.js');
  test('строк дії підтвердження залежить від пільги', () => {
    const from = new Date('2026-01-15T12:00:00Z');
    assert.equal(b.computeValidUntil('student', from).toISOString().slice(0, 10), '2027-01-15');
    assert.equal(b.computeValidUntil('pensioner', from).toISOString().slice(0, 10), '2029-01-15');
  });
  test('пільга чинна лише після підтвердження і до кінця строку', () => {
    const now = new Date('2026-06-01');
    assert.equal(b.isBenefitActive({ status: 'approved', validUntil: new Date('2026-12-01') }, now), true);
    assert.equal(b.isBenefitActive({ status: 'approved', validUntil: new Date('2026-05-01') }, now), false);
    assert.equal(b.isBenefitActive({ status: 'pending', validUntil: new Date('2026-12-01') }, now), false);
    assert.equal(b.isBenefitActive(null, now), false);
  });
  test('зберігаються лише останні 4 символи номера', () => {
    assert.equal(b.normalizeDocTail('АА 513940'), '3940');
    assert.equal(b.normalizeDocTail('A-12'), null);
  });
});
