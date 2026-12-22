import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

let socket = null;
export function getSocket() {
  if (!socket) socket = io({ transports: ['websocket', 'polling'] });
  return socket;
}

// Підписка на оновлення конкретної події в реальному часі:
//   onChange  — зміни статусів місць і цін;
//   onViewers — кількість людей, які зараз дивляться сторінку події.
export function useEventSocket(eventId, onChange, onViewers) {
  const handlers = useRef({ onChange, onViewers });
  handlers.current = { onChange, onViewers };

  useEffect(() => {
    if (!eventId) return;
    const s = getSocket();
    const join = () => s.emit('event:join', eventId);
    const seats = (msg) => { if (msg.eventId === eventId) handlers.current.onChange?.(msg); };
    const viewers = (msg) => { if (msg.eventId === eventId) handlers.current.onViewers?.(msg.count); };
    join();
    s.on('connect', join); // повторне приєднання після розриву з'єднання
    s.on('seats:changed', seats);
    s.on('event:viewers', viewers);
    return () => {
      s.emit('event:leave', eventId);
      s.off('connect', join);
      s.off('seats:changed', seats);
      s.off('event:viewers', viewers);
    };
  }, [eventId]);
}

// Підписка на нові покупки на всій платформі (жива стрічка на головній)
export function useSalesFeed(onSale) {
  const handler = useRef(onSale);
  handler.current = onSale;
  useEffect(() => {
    const s = getSocket();
    const listener = (sale) => handler.current(sale);
    s.on('sales:new', listener);
    return () => s.off('sales:new', listener);
  }, []);
}
