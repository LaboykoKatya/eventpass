import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    tickets: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' }],
    total: { type: Number, required: true },
    giftCard: { type: mongoose.Schema.Types.ObjectId, ref: 'GiftCard' },
    giftAmount: { type: Number, default: 0 }, // списано з сертифіката
    paidByCard: { type: Number }, // сплачено карткою (імітація)
    status: { type: String, enum: ['paid', 'partially_refunded', 'refunded'], default: 'paid' },
    paymentRef: { type: String, required: true },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ event: 1, createdAt: 1 });

export default mongoose.model('Order', orderSchema);
