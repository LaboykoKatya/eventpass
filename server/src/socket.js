import { Server } from 'socket.io';
import config from './config/index.js';

// Обмін у реальному часі: кожна подія має власну «кімнату» event:<id>.
// Клієнт, який відкрив сторінку події, приєднується до кімнати і отримує
// оновлення статусів місць і кількість глядачів одразу, без перезавантаження сторінки.
let io = null;

const roomOf = (eventId) => `event:${eventId}`;

// Скільки вкладок зараз відкрили сторінку події
function broadcastViewers(eventId) {
  const count = io.sockets.adapter.rooms.get(roomOf(eventId))?.size || 0;
  io.to(roomOf(eventId)).emit('event:viewers', { eventId, count });
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.isProduction ? false : config.clientUrl },
  });

  io.on('connection', (socket) => {
    socket.on('event:join', (eventId) => {
      if (typeof eventId !== 'string' || eventId.length > 40) return;
      socket.join(roomOf(eventId));
      broadcastViewers(eventId);
    });
    socket.on('event:leave', (eventId) => {
      socket.leave(roomOf(eventId));
      broadcastViewers(eventId);
    });
    // Під час відключення повідомляємо кімнати, з яких вийшов глядач
    socket.on('disconnecting', () => {
      const rooms = [...socket.rooms].filter((r) => r.startsWith('event:'));
      setImmediate(() => rooms.forEach((r) => broadcastViewers(r.slice(6))));
    });
  });

  return io;
}

// changes: { held: [seatKey], sold: [seatKey], released: [seatKey], occupancy, prices }
export function emitSeatChanges(eventId, changes) {
  if (io) io.to(roomOf(eventId)).emit('seats:changed', { eventId: String(eventId), ...changes });
}

// Нова покупка — для живої стрічки на головній (без персональних даних)
export function emitSale(sale) {
  if (io) io.emit('sales:new', sale);
}
