import { releaseExpiredHolds } from '../services/booking.js';

// Кожні 15 секунд звільняє місця, бронювання яких прострочене,
// і повідомляє про це всіх відвідувачів сторінки події.
export function startReleaseJob(intervalMs = 15000) {
  const timer = setInterval(async () => {
    try {
      const n = await releaseExpiredHolds();
      if (n) console.log(`Звільнено прострочених бронювань: ${n}`);
    } catch (err) {
      console.error('Помилка фонового звільнення місць:', err.message);
    }
  }, intervalMs);
  timer.unref();
  return timer;
}
