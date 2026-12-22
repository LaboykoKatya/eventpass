import mongoose from 'mongoose';

export const CATEGORIES = ['concert', 'theatre', 'standup', 'conference', 'festival', 'kids'];
export const EVENT_STATUSES = ['draft', 'pending', 'published', 'rejected', 'cancelled'];

// Сектор залу: або місця рядами (seated), або танцпол / фан-зона з лімітом (standing)
const sectorSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['seated', 'standing'], default: 'seated' },
    color: { type: String, default: '#4F8BEB' },
    basePrice: { type: Number, required: true, min: 0 },
    rows: { type: Number, min: 1, max: 40 },
    seatsPerRow: { type: Number, min: 1, max: 60 },
    capacity: { type: Number, min: 1, max: 20000 },
    // Місця, яких фізично немає (прохід, колона): ключі "ряд-місце"
    gaps: { type: [String], default: [] },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 4000 },
    category: { type: String, enum: CATEGORIES, required: true },
    city: { type: String, required: true, trim: true },
    venueName: { type: String, required: true, trim: true },
    address: { type: String, default: '', trim: true },
    date: { type: Date, required: true },
    durationMin: { type: Number, default: 120, min: 15 },
    posterUrl: { type: String, default: '' },
    // Автор фото постера (для фото зі стоків)
    posterCredit: {
      author: { type: String, default: '' },
      url: { type: String, default: '' },
    },
    tags: { type: [String], default: [] },
    sectors: { type: [sectorSchema], validate: (v) => v.length > 0 },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Пільги: знижка у відсотках для кожної категорії (0 — пільга вимкнена)
    discounts: {
      student: { type: Number, min: 0, max: 90, default: 25 },
      pensioner: { type: Number, min: 0, max: 90, default: 30 },
      military: { type: Number, min: 0, max: 90, default: 50 },
    },
    status: { type: String, enum: EVENT_STATUSES, default: 'pending' },
    rejectReason: { type: String, default: '' },
  },
  { timestamps: true }
);

eventSchema.index({ status: 1, date: 1 });
eventSchema.index({ organizer: 1 });

export default mongoose.model('Event', eventSchema);
