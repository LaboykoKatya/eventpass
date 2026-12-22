import mongoose from 'mongoose';

export const GIFT_DESIGNS = ['stage', 'aurora', 'gold'];

// Подарунковий сертифікат: номінал, залишок і історія операцій
const giftCardSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    amount: { type: Number, required: true }, // номінал
    balance: { type: Number, required: true }, // поточний залишок
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipientName: { type: String, default: '', trim: true, maxlength: 60 },
    message: { type: String, default: '', trim: true, maxlength: 200 },
    design: { type: String, enum: GIFT_DESIGNS, default: 'stage' },
    paymentRef: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    history: [
      {
        _id: false,
        kind: { type: String, enum: ['purchase', 'charge', 'refund'], required: true },
        amount: { type: Number, required: true }, // + поповнення, − списання
        order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
        note: { type: String, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

giftCardSchema.index({ buyer: 1, createdAt: -1 });

giftCardSchema.methods.toPublic = function (full = true) {
  const expired = this.expiresAt < new Date();
  return {
    id: String(this._id),
    code: full ? this.code : `${this.code.slice(0, 3)}••••-${this.code.slice(-4)}`,
    amount: this.amount,
    balance: this.balance,
    recipientName: this.recipientName,
    message: this.message,
    design: this.design,
    expiresAt: this.expiresAt,
    status: expired ? 'expired' : this.balance === 0 ? 'spent' : 'active',
    history: full ? this.history : undefined,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('GiftCard', giftCardSchema);
