import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import config from './config/index.js';
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import orderRoutes from './routes/orders.js';
import ticketRoutes from './routes/tickets.js';
import adminRoutes from './routes/admin.js';
import imageRoutes from './routes/images.js';
import benefitRoutes from './routes/benefits.js';
import giftCardRoutes from './routes/giftcards.js';
import { notFound, errorHandler } from './middleware/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          // accounts.google.com — кнопка «Увійти через Google»
          scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
          frameSrc: ["'self'", 'https://accounts.google.com/gsi/'],
          // Шрифти підключено локально; дрібні файли збірка вбудовує як data:
          fontSrc: ["'self'", 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", 'ws:', 'wss:', 'https://accounts.google.com/gsi/'],
          mediaSrc: ["'self'", 'blob:'],
        },
      },
      // Потрібно для вікна входу Google
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );
  if (!config.isProduction) app.use(cors({ origin: config.clientUrl }));
  // Заявки на пільги містять фото документа (до 2 МБ, у base64 ≈ 2,7 МБ)
  app.use('/api/benefits', express.json({ limit: '3mb' }));
  app.use(express.json({ limit: '200kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  // REST API
  app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/images', imageRoutes);
  app.use('/api/giftcards', giftCardRoutes);
  app.use('/api/benefits', benefitRoutes);
  app.use('/api', notFound);

  // Зібраний клієнт (npm run build) віддається тим самим сервером
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
