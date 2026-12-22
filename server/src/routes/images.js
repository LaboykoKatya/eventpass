import express, { Router } from 'express';
import mongoose from 'mongoose';
import Image, { MAX_IMAGE_BYTES, detectImageType } from '../models/Image.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// POST /api/images — завантаження постера організатором.
// Тіло запиту — сам файл (не JSON), Content-Type: image/webp | image/jpeg | image/png
router.post(
  '/',
  requireAuth,
  requireRole('organizer'),
  express.raw({ type: ['image/webp', 'image/jpeg', 'image/png'], limit: MAX_IMAGE_BYTES }),
  asyncHandler(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new HttpError(400, 'Файл зображення порожній або має непідтримуваний формат');
    const type = detectImageType(req.body);
    if (!type) throw new HttpError(400, 'Підтримуються лише зображення JPEG, PNG або WebP');
    const image = await Image.create({ data: req.body, contentType: type, size: req.body.length, owner: req.user._id });
    res.status(201).json({ id: String(image._id), url: `/api/images/${image._id}`, size: image.size });
  })
);

// GET /api/images/:id — віддача зображення з довгим кешуванням (вміст за id ніколи не змінюється)
router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Зображення не знайдено');
  const image = await Image.findById(req.params.id).lean();
  if (!image) throw new HttpError(404, 'Зображення не знайдено');
  res.set({
    'Content-Type': image.contentType,
    'Content-Length': image.size,
    'Cache-Control': 'public, max-age=31536000, immutable',
  });
  res.send(image.data.buffer ? Buffer.from(image.data.buffer) : image.data);
}));

export default router;
