import { STATUS_LABELS, STATUS_TONES } from '../utils/format';

const TONES = {
  ok: 'bg-ok/12 text-ok',
  warn: 'bg-warn/14 text-warn',
  danger: 'bg-danger/12 text-danger',
  neutral: 'bg-white/[0.08] text-ink-soft',
  ice: 'bg-ice/15 text-ice',
  gold: 'bg-gold/15 text-gold',
  dark: 'bg-ink text-paper',
};

// Мітка статусу: квиток, замовлення, подія, роль
export default function Badge({ status, tone, children }) {
  const t = tone || STATUS_TONES[status] || 'neutral';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap uppercase ${TONES[t]}`}>
      {children || STATUS_LABELS[status] || status}
    </span>
  );
}
