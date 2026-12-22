import mongoose from 'mongoose';
import { HttpError } from '../utils/http.js';

export function notFound(req, res, next) {
  next(new HttpError(404, `Маршрут ${req.method} ${req.originalUrl} не існує`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: 'Дані заповнено некоректно', details: Object.values(err.errors).map((e) => e.message) });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: 'Некоректний ідентифікатор' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Некоректний JSON у запиті' });
  }
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Внутрішня помилка сервера' : err.message, details: err.details });
}
