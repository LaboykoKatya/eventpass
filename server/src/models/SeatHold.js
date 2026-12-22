import mongoose from 'mongoose';

// Один документ = одне зайняте місце на одній події.
// Унікальний індекс (event, seatKey) гарантує на рівні БД,
// що одне місце не можна утримати або продати двічі навіть при одночасних запитах.
const seatHoldSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    seatKey: { type: String, required: true }, // "sectorId:ряд:місце" або "sectorId:GA:номер"
    sectorId: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['held', 'sold'], default: 'held' },
    basePrice: { type: Number }, // повна ціна, зафіксована в момент вибору місця
    fare: { type: String, enum: ['full', 'student', 'pensioner', 'military'], default: 'full' },
    price: { type: Number, required: true }, // ціна з урахуванням тарифу (пільги)
    expiresAt: { type: Date }, // тільки для status = held
    ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' },
  },
  { timestamps: true }
);

seatHoldSchema.index({ event: 1, seatKey: 1 }, { unique: true });
seatHoldSchema.index({ status: 1, expiresAt: 1 });
seatHoldSchema.index({ user: 1, event: 1 });

export default mongoose.model('SeatHold', seatHoldSchema);
