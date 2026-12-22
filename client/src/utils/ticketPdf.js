import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { FARE_LABELS, formatDateTime, formatPrice } from './format';

// Квиток малюється на canvas шрифтами сторінки (з кирилицею),
// а потім вставляється в PDF як зображення. Так не потрібно вбудовувати шрифти в jsPDF.
export async function downloadTicketPdf(ticket) {
  // Шрифти могли ще не завантажитися: canvas сам їх не підвантажує
  await Promise.all(['800 40px Unbounded', '600 46px Oswald', '500 22px Manrope', '700 28px Manrope'].map((f) => document.fonts.load(f, 'Квиток')));
  const W = 1600, H = 700, S = 2; // масштаб 2 для чіткого друку
  const c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const g = c.getContext('2d');
  g.scale(S, S);

  const ink = '#0B1020', accent = '#0E1830', teal = '#0E1830', paper = '#F6F3EC', muted = '#6B7287', gold = '#E2B46B';
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  g.fillStyle = teal; g.fillRect(0, 0, 1080, 120);
  g.fillStyle = accent; g.fillRect(1120, 0, W - 1120, H);

  // перфорація
  g.fillStyle = paper;
  for (let y = 10; y < H; y += 28) { g.beginPath(); g.arc(1100, y, 7, 0, Math.PI * 2); g.fill(); }

  g.fillStyle = gold; g.font = '800 40px Unbounded'; g.fillText('EVENTPASS', 60, 78);
  g.fillStyle = '#9EC5FF'; g.font = '600 20px Manrope'; g.textAlign = 'right';
  g.fillText('/ ЕЛЕКТРОННИЙ КВИТОК', 1040, 72); g.textAlign = 'left';

  const ev = ticket.event;
  g.fillStyle = ink; g.font = '600 56px Oswald';
  wrap(g, ev.title.toUpperCase(), 60, 215, 980, 62, 2);

  const rows = [
    ['Дата і час', formatDateTime(ev.date)],
    ['Місце проведення', `${ev.venueName}, ${ev.city}${ev.address ? ', ' + ev.address : ''}`],
    ['Сектор', ticket.sectorName],
    ['Місце', ticket.seatLabel],
    ['Ціна', formatPrice(ticket.price) + (ticket.fare && ticket.fare !== 'full' ? ` · ${FARE_LABELS[ticket.fare].toLowerCase()}` : '')],
    ['Власник', ticket.user?.name || ''],
  ];
  let y = 360;
  rows.forEach(([k, v], i) => {
    const x = i % 2 === 0 ? 60 : 580;
    if (i % 2 === 0 && i) y += 92;
    g.fillStyle = muted; g.font = '600 18px Manrope'; g.fillText(k.toUpperCase(), x, y);
    g.fillStyle = ink; g.font = '700 28px Manrope'; wrap(g, v, x, y + 38, 480, 32, 1);
  });

  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, ticket.qrPayload, { width: 400, margin: 2, errorCorrectionLevel: 'M', color: { dark: ink, light: '#FFFFFF' } });
  g.drawImage(qr, 1160, 110, 400, 400);
  g.fillStyle = '#FFFFFF'; g.font = '600 22px Manrope'; g.textAlign = 'center';
  g.fillText('ПОКАЖІТЬ КОД НА ВХОДІ', 1360, 560);
  g.font = '500 18px Manrope'; g.fillText(`№ ${String(ticket.id).slice(-10).toUpperCase()}`, 1360, 600);
  g.textAlign = 'left';

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [W / 8, H / 8] });
  pdf.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, W / 8, H / 8);
  pdf.save(`eventpass-ticket-${String(ticket.id).slice(-6)}.pdf`);
}

function wrap(g, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(' ');
  let line = '', n = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) {
      if (++n === maxLines) { g.fillText(line + '…', x, y); return; }
      g.fillText(line, x, y); line = w; y += lineH;
    } else line = test;
  }
  g.fillText(line, x, y);
}
