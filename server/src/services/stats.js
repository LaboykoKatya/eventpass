import Ticket from '../models/Ticket.js';
import Event from '../models/Event.js';
import { eventCapacity, sectorCapacity } from './layout.js';

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

// Аналітика продажів для однієї події:
//   заповненість       = продані / місткість
//   виручка            = Σ ціна проданих − Σ повернених сум
//   відвідуваність     = використані на вході / продані
//   продажі по днях за останні N днів
export async function eventStats(event, { days = 30 } = {}) {
  const tickets = await Ticket.find({ event: event._id }).lean();
  const capacity = eventCapacity(event);
  const active = tickets.filter((t) => t.status !== 'refunded');
  const used = tickets.filter((t) => t.status === 'used');
  const refunded = tickets.filter((t) => t.status === 'refunded');
  const revenue =
    tickets.reduce((s, t) => s + t.price, 0) - refunded.reduce((s, t) => s + (t.refundAmount || 0), 0);

  const bySector = event.sectors.map((s) => {
    const sold = active.filter((t) => t.sectorId === s.id);
    const cap = sectorCapacity(s);
    return {
      id: s.id, name: s.name, color: s.color, capacity: cap, sold: sold.length,
      occupancy: cap ? sold.length / cap : 0, revenue: sold.reduce((sum, t) => sum + t.price, 0),
    };
  });

  const today = new Date();
  const salesByDay = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    salesByDay.push({ date: dayKey(d), count: 0, revenue: 0 });
  }
  const index = new Map(salesByDay.map((r, i) => [r.date, i]));
  for (const t of tickets) {
    const i = index.get(dayKey(t.createdAt));
    if (i !== undefined) {
      salesByDay[i].count += 1;
      salesByDay[i].revenue += t.price;
    }
  }

  const byFare = {};
  for (const t of active) byFare[t.fare || 'full'] = (byFare[t.fare || 'full'] || 0) + 1;
  const discountTotal = active.reduce((s, t) => s + ((t.fullPrice ?? t.price) - t.price), 0);
  const giftPaid = active.reduce((s, t) => s + (t.giftShare || 0), 0);

  return {
    capacity,
    sold: active.length,
    byFare,
    discountTotal,
    giftPaid,
    refunded: refunded.length,
    used: used.length,
    occupancy: capacity ? active.length / capacity : 0,
    attendance: active.length ? used.length / active.length : 0,
    revenue,
    averagePrice: active.length ? Math.round(active.reduce((s, t) => s + t.price, 0) / active.length) : 0,
    bySector,
    salesByDay,
  };
}

// Зведення по всіх подіях організатора (або по всій платформі для адміністратора)
export async function summaryStats(filter = {}) {
  const events = await Event.find(filter).lean();
  const ids = events.map((e) => e._id);
  const tickets = await Ticket.find({ event: { $in: ids } }).lean();
  const active = tickets.filter((t) => t.status !== 'refunded');
  const revenue =
    tickets.reduce((s, t) => s + t.price, 0) -
    tickets.filter((t) => t.status === 'refunded').reduce((s, t) => s + (t.refundAmount || 0), 0);
  const capacity = events.reduce((s, e) => s + eventCapacity(e), 0);

  const byCategory = {};
  for (const e of events) byCategory[e.category] = { events: (byCategory[e.category]?.events || 0) + 1, sold: byCategory[e.category]?.sold || 0 };
  const catOf = new Map(events.map((e) => [String(e._id), e.category]));
  for (const t of active) byCategory[catOf.get(String(t.event))].sold += 1;

  return {
    events: events.length,
    upcoming: events.filter((e) => new Date(e.date) > new Date() && e.status === 'published').length,
    pending: events.filter((e) => e.status === 'pending').length,
    sold: active.length,
    revenue,
    occupancy: capacity ? active.length / capacity : 0,
    byCategory,
  };
}
