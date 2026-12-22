import SeatHold from '../models/SeatHold.js';
import { eventCapacity } from './layout.js';
import { priceTable } from './pricing.js';

// Кількість зайнятих місць для набору подій одним запитом до БД
export async function takenCounts(eventIds) {
  if (eventIds.length === 0) return new Map();
  const rows = await SeatHold.aggregate([
    { $match: { event: { $in: eventIds } } },
    { $group: { _id: '$event', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

// Картка події для списків: заповненість, мінімальна поточна ціна, кількість вільних місць
export function toCard(event, taken = 0) {
  const capacity = eventCapacity(event);
  const occupancy = capacity ? taken / capacity : 0;
  const { prices } = priceTable(event, occupancy);
  const values = Object.values(prices);
  return {
    id: String(event._id),
    title: event.title,
    category: event.category,
    city: event.city,
    venueName: event.venueName,
    date: event.date,
    posterUrl: event.posterUrl,
    status: event.status,
    capacity,
    available: capacity - taken,
    occupancy: Number(occupancy.toFixed(4)),
    minPrice: values.length ? Math.min(...values) : 0,
    organizer: event.organizer,
  };
}

export async function toCards(events) {
  const counts = await takenCounts(events.map((e) => e._id));
  return events.map((e) => toCard(e, counts.get(String(e._id)) || 0));
}
