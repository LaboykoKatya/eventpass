// Наповнення бази демонстраційними даними: npm run seed
// Увага: скрипт повністю очищає колекції перед наповненням.
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './config/db.js';
import User from './models/User.js';
import Event from './models/Event.js';
import SeatHold from './models/SeatHold.js';
import Order from './models/Order.js';
import Ticket from './models/Ticket.js';
import Image, { detectImageType } from './models/Image.js';
import { createQrPayload } from './services/qr.js';
import { seatLabel, sectorCapacity } from './services/layout.js';
import { dynamicPrice } from './services/pricing.js';
import { farePrice, DEFAULT_DISCOUNTS } from './services/fares.js';
import GiftCard from './models/GiftCard.js';
import BenefitRequest from './models/BenefitRequest.js';
import { computeValidUntil } from './services/benefits.js';
import fs from 'node:fs';
import { generateGiftCode } from './services/giftcards.js';

const DAY = 86400e3;
const PASSWORD = 'eventpass123';

// Детермінований генератор випадкових чисел, щоб демо-дані були однаковими при кожному запуску
let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const at = (daysFromNow, hour, minute = 0) => {
  const d = new Date(Date.now() + daysFromNow * DAY);
  d.setHours(hour, minute, 0, 0);
  return d;
};

const layouts = {
  concertHall: [
    { id: 'FAN', name: 'Фан-зона', kind: 'standing', color: '#E86262', basePrice: 900, capacity: 300 },
    { id: 'P', name: 'Партер', kind: 'seated', color: '#4F8BEB', basePrice: 1200, rows: 10, seatsPerRow: 18, gaps: [] },
    { id: 'B', name: 'Балкон', kind: 'seated', color: '#22AC88', basePrice: 650, rows: 5, seatsPerRow: 16, gaps: [] },
  ],
  theatre: [
    { id: 'P', name: 'Партер', kind: 'seated', color: '#22AC88', basePrice: 600, rows: 12, seatsPerRow: 20, gaps: ['1-1', '1-20', '2-1', '2-20'] },
    { id: 'A', name: 'Амфітеатр', kind: 'seated', color: '#C4862B', basePrice: 400, rows: 5, seatsPerRow: 16, gaps: [] },
    { id: 'L', name: 'Ложі', kind: 'seated', color: '#E86262', basePrice: 1000, rows: 2, seatsPerRow: 6, gaps: [] },
  ],
  club: [
    { id: 'T', name: 'Столики', kind: 'seated', color: '#E86262', basePrice: 700, rows: 3, seatsPerRow: 10, gaps: [] },
    { id: 'H', name: 'Зал', kind: 'seated', color: '#4F8BEB', basePrice: 450, rows: 7, seatsPerRow: 14, gaps: [] },
  ],
  conference: [
    { id: 'VIP', name: 'VIP (перші ряди)', kind: 'seated', color: '#C4862B', basePrice: 3500, rows: 3, seatsPerRow: 12, gaps: [] },
    { id: 'STD', name: 'Стандарт', kind: 'standing', color: '#4F8BEB', basePrice: 1500, capacity: 250 },
  ],
  festival: [
    { id: 'GA', name: 'Загальний вхід', kind: 'standing', color: '#22AC88', basePrice: 1400, capacity: 1500 },
    { id: 'VIP', name: 'VIP-зона', kind: 'standing', color: '#C4862B', basePrice: 3200, capacity: 200 },
  ],
  kids: [
    { id: 'P', name: 'Зал', kind: 'seated', color: '#22AC88', basePrice: 300, rows: 8, seatsPerRow: 16, gaps: [] },
  ],
};

const eventsData = [
  { photo: ['DNAkJbAd-eE', 'Nadiia Ganzhyi'], title: 'Оркестр «Нічне місто»: кіномузика наживо', category: 'concert', city: 'Львів', venueName: 'Львівська філармонія', address: 'вул. Чайковського, 7', date: at(18, 19), layout: 'theatre', fill: 0.62, tags: ['оркестр', 'кіно'], description: 'Симфонічний оркестр виконує саундтреки до відомих фільмів і серіалів. Дві години музики з відеорядом на великому екрані.' },
  { photo: ['LHR6tUw8N34', 'Magnus Lunay'], title: 'Гурт «Північний вітер». Тур «Повернення»', category: 'concert', city: 'Київ', venueName: 'Палац спорту', address: 'Спортивна площа, 1', date: at(41, 20), layout: 'concertHall', fill: 0.35, tags: ['рок', 'тур'], description: 'Великий сольний концерт з новою програмою: пісні з нового альбому та улюблені хіти. Фан-зона відкривається за дві години до початку.' },
  { photo: ['ojVMh1QTVGY', 'Oscar Keys'], title: 'Вечір стендапу: «Без цензури, але ввічливо»', category: 'standup', city: 'Львів', venueName: 'Клуб «Підвал»', address: 'пл. Ринок, 14', date: at(6, 20, 30), layout: 'club', fill: 0.81, tags: ['гумор', '18+'], description: 'П’ятеро комiкiв з новими програмами. Найкращі місця — за столиками біля сцени.' },
  { photo: ['K5z4_sOJMos', 'Peter Herrmann'], title: 'Вистава «Сад, якого немає»', category: 'theatre', city: 'Київ', venueName: 'Театр на Подолі', address: 'Андріївський узвіз, 20Б', date: at(12, 19), layout: 'theatre', fill: 0.74, tags: ['драма', 'прем’єра'], description: 'Камерна драма про родину, яка повертається до старого будинку. Тривалість — 2 години з антрактом.' },
  { photo: ['lDzyjg14g2c', 'Vadim Kuznetsov'], title: 'Frontend Weekend 2026', category: 'conference', city: 'Львів', venueName: 'Lviv IT Arena Hall', address: 'вул. Городоцька, 174', date: at(33, 10), durationMin: 480, layout: 'conference', fill: 0.28, tags: ['IT', 'React', 'веб'], description: 'Конференція для веб-розробників: 12 доповідей про React, продуктивність і доступність інтерфейсів, нетворкінг і воркшопи.' },
  { photo: ['DjIoVIM_InQ', 'Should Wang'], title: 'Фестиваль «Літо біля моря»', category: 'festival', city: 'Одеса', venueName: 'Ланжерон Арена', address: 'Ланжеронівський узвіз, 2', date: at(58, 16), durationMin: 480, layout: 'festival', fill: 0.18, tags: ['опен-ейр', 'електроніка'], description: 'Два сцени, 15 виконавців, фудкорт і зона відпочинку біля моря.' },
  { photo: ['kOd5LTdXt6Q', 'Denny Müller'], title: 'Джазовий вечір «Синій годинник»', category: 'concert', city: 'Харків', venueName: 'Харківська філармонія', address: 'вул. Римарська, 21', date: at(9, 19), layout: 'theatre', fill: 0.47, tags: ['джаз'], description: 'Квартет грає джазові стандарти та власні композиції.' },
  { photo: ['SQHHCA1BaaE', 'Liu'], title: 'Казка «Пригоди паперового кораблика»', category: 'kids', city: 'Львів', venueName: 'Театр ляльок', address: 'пл. Данила Галицького, 1', date: at(4, 12), durationMin: 60, layout: 'kids', fill: 0.55, tags: ['діти', '3+'], description: 'Лялькова вистава для дітей від 3 років про дружбу і відвагу.' },
  { photo: ['l3abtqeY38E', 'Matthew Jungling'], title: 'Стендап-тур «Всі свої»', category: 'standup', city: 'Дніпро', venueName: 'Менора Хол', address: 'вул. Шолом-Алейхема, 4/26', date: at(22, 19), layout: 'club', fill: 0.4, tags: ['гумор'], description: 'Сольна програма з історіями про переїзди, родину та роботу.' },
  { photo: ['tCFbHdEIUMU', 'Declan Sun'], title: 'Product Day: як будувати продукти', category: 'conference', city: 'Київ', venueName: 'UNIT.City', address: 'вул. Дорогожицька, 3', date: at(27, 10), durationMin: 420, layout: 'conference', fill: 0.52, tags: ['продукт', 'менеджмент'], description: 'Доповіді продакт-менеджерів, кейси українських продуктів і панельна дискусія.' },
  { photo: ['tAFPfaSVjNQ', 'Claire P'], title: 'Опера «Чарівна флейта»', category: 'theatre', city: 'Одеса', venueName: 'Одеський оперний театр', address: 'пров. Чайковського, 1', date: at(15, 18), layout: 'theatre', fill: 0.66, tags: ['опера', 'класика'], description: 'Класична постановка опери Моцарта мовою оригіналу з українськими субтитрами.' },
  { photo: ['en5ZO09jgCI', 'Jez Timms'], title: 'Акустичний концерт «Тиша між піснями»', category: 'concert', city: 'Львів', venueName: 'Палац мистецтв', address: 'вул. Коперника, 17', date: at(45, 19), layout: 'concertHall', fill: 0.09, tags: ['акустика', 'інді'], description: 'Камерний концерт при свічках. Ранні квитки — зі знижкою 15 %.' },
];

// Фото для демо-подій — з Unsplash (безкоштовна ліцензія Unsplash, без людей у кадрі).
// Завантажуються в базу один раз під час наповнення, тож сайт показує їх і без інтернету.
// Якщо завантажити не вдалося, подія отримає згенерований постер.
async function downloadPhoto([unsplashId, author]) {
  const url = `https://unsplash.com/photos/${unsplashId}/download?force=true&w=1400`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'follow', headers: { 'User-Agent': 'EventPass-coursework-seed/1.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = Buffer.from(await res.arrayBuffer());
    const contentType = detectImageType(data);
    if (!contentType) throw new Error('не зображення');
    const image = await Image.create({ data, contentType, size: data.length, credit: { author, url: `https://unsplash.com/photos/${unsplashId}` } });
    return { posterUrl: `/api/images/${image._id}`, posterCredit: image.credit };
  } catch (err) {
    console.warn(`  Фото ${unsplashId} не завантажено (${err.message}) — буде згенерований постер`);
    return {};
  }
}

const BUYER_NAMES = [
  'Остап Гнатюк', 'Ірина Мельник', 'Дмитро Савчук', 'Софія Литвин', 'Ганна Кравець', 'Василь Ткачук',
  'Тарас Олійник', 'Юлія Марченко', 'Олена Гуменюк', 'Ганна Шевчук', 'Андрій Бондар', 'Назар Поліщук',
];

async function run() {
  await connectDB();
  await Promise.all([User, Event, SeatHold, Order, Ticket, Image, GiftCard, BenefitRequest].map((m) => m.deleteMany({})));

  const hash = await User.hashPassword(PASSWORD);
  const [admin, organizer, organizer2, controller, ...buyers] = await User.insertMany([
    { name: 'Адміністратор', email: 'admin@eventpass.ua', role: 'admin', passwordHash: hash, city: 'Львів' },
    { name: 'Агенція «Сцена»', email: 'organizer@eventpass.ua', role: 'organizer', passwordHash: hash, city: 'Львів' },
    { name: 'Київ Концерт', email: 'kyiv@eventpass.ua', role: 'organizer', passwordHash: hash, city: 'Київ' },
    { name: 'Контролер Олег', email: 'controller@eventpass.ua', role: 'controller', passwordHash: hash, city: 'Львів' },
    { name: 'Марія Коваль', email: 'buyer@eventpass.ua', role: 'buyer', passwordHash: hash, city: 'Львів' },
    ...BUYER_NAMES.map((name, i) => ({ name, email: `user${i + 1}@example.com`, role: 'buyer', passwordHash: hash, city: pick(['Львів', 'Київ', 'Одеса', 'Харків']) })),
  ]);

  // Підтверджені пільги: Марія — студентка; частина інших покупців — студенти, пенсіонери, військові.
  // Ще дві заявки чекають на розгляд адміністратора (з демо-фото документів), одна відхилена.
  const BENEFIT_OF = { 0: 'student', 1: 'student', 2: 'student', 3: 'student', 4: 'student', 5: 'pensioner', 6: 'pensioner', 7: 'military' };
  const approved = Object.entries(BENEFIT_OF).map(([i, category]) => {
    const reviewedAt = new Date(Date.now() - (20 + Number(i) * 3) * DAY);
    return {
      user: buyers[i]._id, category, status: 'approved', fullName: buyers[i].name,
      docTail: String(1000 + ((Number(i) * 7919) % 9000)), reviewedBy: admin._id, reviewedAt,
      validUntil: computeValidUntil(category, reviewedAt), createdAt: new Date(reviewedAt - DAY),
    };
  });
  const sampleDoc = (file) => {
    const data = fs.readFileSync(new URL(`./seed-assets/${file}`, import.meta.url));
    return { data, contentType: 'image/webp', size: data.length };
  };
  await BenefitRequest.insertMany([
    ...approved,
    { user: buyers[10]._id, category: 'pensioner', status: 'pending', fullName: 'Шевчук Ганна Петрівна', docTail: '2271', doc: sampleDoc('sample-pensioner.webp'), createdAt: new Date(Date.now() - 3 * 3600e3) },
    { user: buyers[11]._id, category: 'military', status: 'pending', fullName: 'Бондар Андрій Олегович', docTail: '3940', doc: sampleDoc('sample-military.webp'), createdAt: new Date(Date.now() - 40 * 60e3) },
    { user: buyers[12]._id, category: 'student', status: 'rejected', fullName: buyers[12].name, docTail: '5521', reason: 'Фото нечітке: не видно ПІБ і терміну дії. Сфотографуйте документ при денному світлі', reviewedBy: admin._id, reviewedAt: new Date(Date.now() - 2 * DAY), createdAt: new Date(Date.now() - 3 * DAY) },
  ], { timestamps: false });
  const benefitOf = new Map(approved.map((a) => [String(a.user), a]));

  console.log('Завантаження фото для подій з Unsplash...');
  const posters = await Promise.all(eventsData.map((e) => downloadPhoto(e.photo)));
  const events = await Event.insertMany(
    eventsData.map(({ photo, ...e }, i) => ({
      ...e, ...posters[i], durationMin: e.durationMin || 120, sectors: layouts[e.layout],
      organizer: i % 3 === 1 ? organizer2._id : organizer._id, status: 'published',
    }))
  );
  // Подія на модерації, щоб адміністратору було що перевірити
  await Event.create({
    ...(await downloadPhoto(['WW1jsInXgwM', 'Rob Laughter'])), title: 'Лекція «Як слухати класичну музику»', category: 'conference', city: 'Львів', venueName: 'Бібліотека «Вежа»',
    date: at(20, 18), sectors: [{ id: 'H', name: 'Зал', kind: 'seated', color: '#4F8BEB', basePrice: 200, rows: 5, seatsPerRow: 10, gaps: [] }],
    organizer: organizer._id, status: 'pending', description: 'Відкрита лекція музикознавиці для всіх охочих.',
  });

  // Історія продажів: квитки розподілено по останніх 25 днях, щоб були дані для графіків
  const holds = [], tickets = [], orders = [];
  for (const [i, event] of events.entries()) {
    const fill = eventsData[i].fill;
    for (const sector of event.sectors) {
      const cap = sectorCapacity(sector);
      const target = Math.round(cap * fill * (0.75 + rand() * 0.5));
      const keys = [];
      if (sector.kind === 'standing') for (let n = 1; n <= Math.min(target, cap); n++) keys.push(`${sector.id}:GA:${n}`);
      else {
        // Заповнюємо передні ряди щільніше — як у реальних продажах
        const all = [];
        for (let r = 1; r <= sector.rows; r++) for (let s = 1; s <= sector.seatsPerRow; s++) {
          if (!sector.gaps.includes(`${r}-${s}`)) all.push({ key: `${sector.id}:${r}:${s}`, w: rand() * (1 + (sector.rows - r) / sector.rows) });
        }
        all.sort((a, b) => b.w - a.w).slice(0, Math.min(target, all.length)).forEach((x) => keys.push(x.key));
      }

      for (let k = 0; k < keys.length; ) {
        const buyer = pick(buyers.slice(1)); // демо-покупець має лише свої квитки
        const size = Math.min(1 + Math.floor(rand() * 4), keys.length - k);
        const createdAt = new Date(Date.now() - Math.pow(rand(), 1.6) * 25 * DAY);
        const daysBefore = (event.date - createdAt) / DAY;
        const price = dynamicPrice(sector.basePrice, { days: daysBefore, occupancy: fill * (k / keys.length) });
        const orderId = new mongoose.Types.ObjectId();
        const orderTickets = [];
        let orderTotal = 0;
        for (const seatKey of keys.slice(k, k + size)) {
          const ticketId = new mongoose.Types.ObjectId();
          const status = rand() < 0.03 ? 'refunded' : 'active';
          // Пільговий тариф — лише в покупців з підтвердженою пільгою (і не на кожен їхній квиток)
          const ben = benefitOf.get(String(buyer._id));
          const fare = ben && rand() < 0.7 ? ben.category : 'full';
          const paid = farePrice(price, fare === 'full' ? 0 : DEFAULT_DISCOUNTS[fare]);
          orderTotal += paid;
          orderTickets.push(ticketId);
          tickets.push({
            _id: ticketId, order: orderId, event: event._id, user: buyer._id, seatKey, sectorId: sector.id,
            sectorName: sector.name, seatLabel: seatLabel(event, seatKey), price: paid, fullPrice: price, fare, status,
            ...(fare !== 'full' && { benefit: { fullName: ben.fullName, docTail: ben.docTail, validUntil: ben.validUntil } }),
            qrPayload: createQrPayload({ ticketId: String(ticketId), eventId: String(event._id), seatKey }),
            ...(status === 'refunded' ? { refundedAt: createdAt, refundAmount: paid } : {}),
            createdAt, updatedAt: createdAt,
          });
          if (status === 'active') holds.push({ event: event._id, seatKey, sectorId: sector.id, user: buyer._id, status: 'sold', basePrice: price, fare, price: paid, ticket: ticketId, createdAt, updatedAt: createdAt });
        }
        orders.push({ _id: orderId, user: buyer._id, event: event._id, tickets: orderTickets, total: orderTotal, paidByCard: orderTotal, paymentRef: `PAY-SEED${orders.length}`, createdAt, updatedAt: createdAt });
        k += size;
      }
    }
  }

  // Квитки демо-покупця (Марія): два на стендап і один на оркестровий концерт
  const maria = buyers[0];
  // Беремо перші вільні місця в потрібному секторі
  const takenKeys = new Set(holds.map((h) => `${h.event}|${h.seatKey}`));
  const freeSeats = (event, sectorId, count) => {
    const sector = event.sectors.find((s) => s.id === sectorId);
    const result = [];
    for (let r = 1; r <= sector.rows && result.length < count; r++)
      for (let s = 1; s <= sector.seatsPerRow && result.length < count; s++) {
        const key = `${sectorId}:${r}:${s}`;
        if (!takenKeys.has(`${event._id}|${key}`) && !sector.gaps.includes(`${r}-${s}`)) result.push(key);
      }
    return result;
  };
  const demo = [
    ...freeSeats(events[2], 'T', 2).map((k) => [events[2], k]),
    ...freeSeats(events[0], 'L', 1).map((k) => [events[0], k]),
  ];
  for (const [event, seatKey] of demo) {
    const ticketId = new mongoose.Types.ObjectId();
    const orderId = new mongoose.Types.ObjectId();
    const sector = event.sectors.find((s) => s.id === seatKey.split(':')[0]);
    const createdAt = new Date(Date.now() - 2 * DAY);
    tickets.push({ _id: ticketId, order: orderId, event: event._id, user: maria._id, seatKey, sectorId: sector.id, sectorName: sector.name, seatLabel: seatLabel(event, seatKey), price: sector.basePrice, fullPrice: sector.basePrice, fare: 'full', status: 'active', qrPayload: createQrPayload({ ticketId: String(ticketId), eventId: String(event._id), seatKey }), createdAt, updatedAt: createdAt });
    holds.push({ event: event._id, seatKey, sectorId: sector.id, user: maria._id, status: 'sold', price: sector.basePrice, ticket: ticketId, createdAt, updatedAt: createdAt });
    orders.push({ _id: orderId, user: maria._id, event: event._id, tickets: [ticketId], total: sector.basePrice, paidByCard: sector.basePrice, paymentRef: `PAY-DEMO${orders.length}`, createdAt, updatedAt: createdAt });
  }

  await Ticket.insertMany(tickets, { timestamps: false });
  await SeatHold.insertMany(holds, { timestamps: false });
  await Order.insertMany(orders, { timestamps: false });

  // Подарункові сертифікати демо-покупця: один новий, один частково використаний
  const year = new Date(Date.now() + 365 * DAY);
  const gifts = await GiftCard.insertMany([
    {
      code: generateGiftCode(), amount: 1000, balance: 1000, buyer: maria._id, recipientName: 'Оленка',
      message: 'З днем народження! Обирай будь-який концерт', design: 'aurora', paymentRef: 'PAY-GIFT1', expiresAt: year,
      history: [{ kind: 'purchase', amount: 1000, note: 'Купівля сертифіката', at: new Date(Date.now() - 5 * DAY) }],
    },
    {
      code: generateGiftCode(), amount: 2000, balance: 650, buyer: maria._id, recipientName: '',
      message: '', design: 'gold', paymentRef: 'PAY-GIFT2', expiresAt: year,
      history: [
        { kind: 'purchase', amount: 2000, note: 'Купівля сертифіката', at: new Date(Date.now() - 20 * DAY) },
        { kind: 'charge', amount: -1350, note: 'Оплата квитків', at: new Date(Date.now() - 12 * DAY) },
      ],
    },
  ]);

  console.log(`Готово: ${events.length + 1} подій, ${await Image.countDocuments()} фото, ${tickets.length} квитків, ${orders.length} замовлень.`);
  console.log(`\nДемо-акаунти (пароль для всіх: ${PASSWORD}):`);
  for (const u of [admin, organizer, controller, maria]) console.log(`  ${u.role.padEnd(10)} ${u.email}`);
  console.log('Заявки на пільги: 2 чекають на розгляд адміністратора (вкладка «Пільги» в адмін-панелі)');
  console.log(`\nПодарункові сертифікати покупця (для перевірки оплати): ${gifts.map((g) => `${g.code} — ${g.balance} грн`).join(', ')}`);
  await disconnectDB();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
