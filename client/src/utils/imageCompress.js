// Стиснення зображення в браузері перед завантаженням на сервер.
//
// 1. Зображення декодується (createImageBitmap).
// 2. Масштабується так, щоб довша сторона була не більше maxSide (пропорції зберігаються):
//      k = min(1, maxSide / max(w, h)),  w' = round(w·k),  h' = round(h·k)
// 3. Перекодовується у WebP з якістю quality (якщо браузер не вміє WebP — у JPEG).
// 4. Якщо результат усе ще більший за maxBytes, якість знижується кроком 0.1 (не нижче 0.5).
//
// Фото з телефона (~4–8 МБ) зазвичай стискається до 150–300 КБ.
export async function compressImage(file, { maxSide = 1600, quality = 0.82, maxBytes = 1.5 * 1024 * 1024 } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('Оберіть файл зображення (JPEG, PNG або WebP)');
  if (file.size > 25 * 1024 * 1024) throw new Error('Файл завеликий: максимум 25 МБ');

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Не вдалося прочитати зображення. Спробуйте інший файл');
  }
  const k = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * k);
  const height = Math.round(bitmap.height * k);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const encode = (type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));
  let q = quality;
  let blob = await encode('image/webp', q);
  const type = blob?.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  if (type === 'image/jpeg') blob = await encode('image/jpeg', q);
  while (blob.size > maxBytes && q > 0.5) {
    q = Math.round((q - 0.1) * 10) / 10;
    blob = await encode(type, q);
  }
  if (blob.size > maxBytes) throw new Error('Не вдалося стиснути зображення до 1,5 МБ. Оберіть менше фото');

  return { blob, width, height, originalSize: file.size, quality: q };
}

export const formatBytes = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} МБ` : `${Math.round(n / 1024)} КБ`);
