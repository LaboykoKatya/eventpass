import mongoose from 'mongoose';

// Зображення (постери подій) зберігаються прямо в MongoDB.
// Клієнт стискає фото до ~1600 px у WebP перед відправкою, тож один постер займає ~100–250 КБ.
const imageSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ['image/webp', 'image/jpeg', 'image/png'], required: true },
    size: { type: Number, required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Автор і джерело (для фото зі стоків)
    credit: {
      author: { type: String, default: '' },
      url: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// Тип файлу визначається за «магічними байтами», а не за заголовком запиту,
// щоб під виглядом картинки не можна було завантажити довільний файл
export function detectImageType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export default mongoose.model('Image', imageSchema);
