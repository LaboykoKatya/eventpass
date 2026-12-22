import mongoose from 'mongoose';

const ticketSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    seatKey: { type: String, required: true },
    sectorId: { type: String, required: true },
    sectorName: { type: String, required: true },
    seatLabel: { type: String, required: true }, // "Ряд 5, місце 12" або "Фан-зона"
    price: { type: Number, required: true }, // сплачена ціна (з урахуванням пільги)
    fullPrice: { type: Number }, // повна ціна місця
    fare: { type: String, enum: ['full', 'student', 'pensioner', 'military'], default: 'full' },
    giftShare: { type: Number, default: 0 }, // частина ціни, сплачена подарунковим сертифікатом
    // Знімок підтвердженої пільги на момент покупки — контролер звіряє ці дані з документом
    benefit: {
      request: { type: mongoose.Schema.Types.ObjectId, ref: 'BenefitRequest' },
      fullName: String,
      docTail: String,
      validUntil: Date,
    },
    status: { type: String, enum: ['active', 'used', 'refunded'], default: 'active' },
    qrPayload: { type: String, required: true },
    usedAt: { type: Date },
    scannedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    refundedAt: { type: Date },
    refundAmount: { type: Number },
  },
  { timestamps: true }
);

ticketSchema.index({ user: 1, createdAt: -1 });
ticketSchema.index({ event: 1, status: 1 });

export default mongoose.model('Ticket', ticketSchema);
