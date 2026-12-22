// Робота зі схемою залу: місткість, ключі місць, підписи, валідація.

export function sectorCapacity(sector) {
  if (sector.kind === 'standing') return sector.capacity || 0;
  return sector.rows * sector.seatsPerRow - (sector.gaps?.length || 0);
}

export function eventCapacity(event) {
  return event.sectors.reduce((sum, s) => sum + sectorCapacity(s), 0);
}

// Ключ місця: "A:5:12" (сектор A, ряд 5, місце 12) або "FAN:GA:37" (37-й квиток фан-зони)
export function parseSeatKey(seatKey) {
  const [sectorId, rowPart, seatPart] = String(seatKey).split(':');
  if (rowPart === 'GA') return { sectorId, standing: true, slot: Number(seatPart) };
  return { sectorId, standing: false, row: Number(rowPart), seat: Number(seatPart) };
}

export function seatLabel(event, seatKey) {
  const p = parseSeatKey(seatKey);
  const sector = event.sectors.find((s) => s.id === p.sectorId);
  if (!sector) return seatKey;
  return p.standing ? sector.name : `Ряд ${p.row}, місце ${p.seat}`;
}

// Чи існує місце з таким ключем у схемі залу цієї події
export function isValidSeat(event, seatKey) {
  const p = parseSeatKey(seatKey);
  const sector = event.sectors.find((s) => s.id === p.sectorId);
  if (!sector) return false;
  if (p.standing) return sector.kind === 'standing' && p.slot >= 1 && p.slot <= sector.capacity;
  if (sector.kind !== 'seated') return false;
  const inRange =
    Number.isInteger(p.row) && Number.isInteger(p.seat) &&
    p.row >= 1 && p.row <= sector.rows && p.seat >= 1 && p.seat <= sector.seatsPerRow;
  return inRange && !sector.gaps.includes(`${p.row}-${p.seat}`);
}

// Чи змінилася геометрія залу (назви й кольори секторів змінювати можна завжди)
export function layoutSignature(sectors) {
  return JSON.stringify(
    sectors.map((s) => [s.id, s.kind || 'seated', s.kind === 'standing' ? s.capacity : [s.rows, s.seatsPerRow, [...(s.gaps || [])].sort()]])
  );
}

// Перевірка схеми, яку надіслав організатор
export function validateSectors(sectors) {
  const errors = [];
  if (!Array.isArray(sectors) || sectors.length === 0) return ['Додайте хоча б один сектор'];
  const ids = new Set();
  sectors.forEach((s, i) => {
    const n = `Сектор ${i + 1}`;
    if (!s.id || !/^[A-Za-z0-9_-]{1,12}$/.test(s.id)) errors.push(`${n}: код має містити 1–12 латинських літер або цифр`);
    if (ids.has(s.id)) errors.push(`${n}: код «${s.id}» повторюється`);
    ids.add(s.id);
    if (!s.name?.trim()) errors.push(`${n}: вкажіть назву`);
    if (!(Number(s.basePrice) >= 0)) errors.push(`${n}: ціна має бути невід'ємним числом`);
    if (s.kind === 'standing') {
      if (!(s.capacity >= 1 && s.capacity <= 20000)) errors.push(`${n}: місткість від 1 до 20 000`);
    } else {
      if (!(s.rows >= 1 && s.rows <= 40)) errors.push(`${n}: рядів від 1 до 40`);
      if (!(s.seatsPerRow >= 1 && s.seatsPerRow <= 60)) errors.push(`${n}: місць у ряду від 1 до 60`);
    }
  });
  return errors;
}
