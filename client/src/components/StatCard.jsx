// Показник з підписом: кабінет організатора, статистика події, адмін-панель
export default function StatCard({ label, value, hint, accent = false }) {
  return (
    <div className={`glass relative overflow-hidden rounded-3xl p-5 ${accent ? 'ring-1 ring-gold/40' : ''}`}>
      {accent && <div className="pointer-events-none absolute -top-12 -right-10 size-40 rounded-full bg-gold/25 blur-3xl" aria-hidden />}
      <p className="relative text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{label}</p>
      <p className={`relative mt-2 font-display text-3xl font-semibold tabular-nums ${accent ? 'text-gold' : ''}`}>{value}</p>
      {hint && <p className="relative mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
