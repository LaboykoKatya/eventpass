import mongoose from 'mongoose';

// Заявка на пільгу (студент / пенсіонер / військовий).
// Покупець завантажує фото документа, адміністратор переглядає його і підтверджує або відхиляє.
// Фото документа — персональні дані, тому:
//   • воно зберігається окремо від публічних зображень і віддається лише адміністратору;
//   • після рішення адміністратора фото видаляється з бази (залишається тільки результат перевірки).
export const BENEFIT_CATEGORIES = ['student', 'pensioner', 'military'];
export const BENEFIT_STATUSES = ['pending', 'approved', 'rejected', 'revoked'];

const benefitRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: BENEFIT_CATEGORIES, required: true },
    status: { type: String, enum: BENEFIT_STATUSES, default: 'pending', index: true },
    // ПІБ так, як у документі, — адміністратор звіряє його з фото
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    // Останні 4 символи номера документа — контролер на вході звіряє їх з документом
    docTail: { type: String, trim: true, maxlength: 4, default: '' },
    doc: {
      data: { type: Buffer, select: false },
      contentType: { type: String, enum: ['image/webp', 'image/jpeg', 'image/png'] },
      size: Number,
    },
    reason: { type: String, maxlength: 300, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    validUntil: Date,
    // Висновок ШІ; decided = true, якщо рішення ухвалено без адміністратора
    ai: {
      verdict: { type: String, enum: ['approve', 'reject', 'manual'] },
      reason: String,
      decided: Boolean,
    },
  },
  { timestamps: true }
);

// Одна активна заявка на категорію: друга заявка «на розгляді» для тієї ж пільги неможлива
benefitRequestSchema.index(
  { user: 1, category: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);

benefitRequestSchema.methods.toPublic = function () {
  const expired = this.status === 'approved' && this.validUntil && this.validUntil < new Date();
  return {
    id: String(this._id),
    category: this.category,
    status: expired ? 'expired' : this.status,
    fullName: this.fullName,
    docTail: this.docTail,
    hasDoc: Boolean(this.doc?.size),
    reason: this.reason,
    ai: this.ai?.verdict ? { verdict: this.ai.verdict, reason: this.ai.reason, decided: Boolean(this.ai.decided) } : null,
    reviewedAt: this.reviewedAt,
    validUntil: this.validUntil,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('BenefitRequest', benefitRequestSchema);
