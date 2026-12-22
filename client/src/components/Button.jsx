import { Link } from 'react-router-dom';

const VARIANTS = {
  // Світла «пігулка» з легким сяйвом — головна дія (як на референсах)
  primary: 'bg-ink text-paper shadow-[0_0_32px_-6px_rgba(255,255,255,.45)] hover:bg-white hover:shadow-[0_0_40px_-4px_rgba(255,255,255,.6)]',
  // Скляна кнопка — другорядна дія
  dark: 'bg-white/10 text-ink ring-1 ring-white/15 backdrop-blur hover:bg-white/15',
  gold: 'bg-accent text-paper shadow-[0_0_32px_-8px_rgba(240,194,123,.7)] hover:bg-[#F7D29A]',
  outline: 'border border-white/20 bg-white/[0.03] text-ink backdrop-blur hover:border-white/60 hover:bg-white/[0.07]',
  light: 'bg-ink text-paper hover:bg-white',
  ghost: 'text-ink hover:bg-white/[0.08]',
  danger: 'bg-danger text-paper hover:brightness-110',
  dangerGhost: 'text-danger hover:bg-danger/10',
};
const SIZES = {
  sm: 'h-9 px-4 text-[11px]',
  md: 'h-11 px-6 text-[12px]',
  lg: 'h-13 px-7 text-[13px]',
};

// Кнопка використовується на кожній сторінці; з `to` рендериться як посилання.
// arrow — стрілка після тексту для дій, що ведуть далі
export default function Button({ variant = 'primary', size = 'md', to, loading, arrow, className = '', children, ...props }) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[0.12em] uppercase transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  const content = <>{children}{arrow && <span aria-hidden className="arrow-nudge text-[1.15em] leading-none">→</span>}</>;
  if (to) return <Link to={to} className={cls} {...props}>{content}</Link>;
  return (
    <button className={cls} disabled={loading || props.disabled} {...props}>
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {content}
    </button>
  );
}
