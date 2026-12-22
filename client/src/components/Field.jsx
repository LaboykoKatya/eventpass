import { useId } from 'react';

const base = 'w-full rounded-xl border border-line bg-card px-3 h-11 text-[15px] outline-none focus:border-ink focus:ring-2 focus:ring-accent/25';

// Поле форми з підписом і підказкою. as = 'input' | 'select' | 'textarea'
export default function Field({ label, hint, error, as = 'input', className = '', children, ...props }) {
  const id = useId();
  const Tag = as;
  const cls = as === 'textarea' ? base.replace('h-11', 'py-2 min-h-28') : base;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && <label htmlFor={id} className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">{label}</label>}
      <Tag id={id} className={`${cls} ${error ? 'border-danger' : ''}`} aria-invalid={Boolean(error)} {...props}>{children}</Tag>
      {(error || hint) && <p className={`text-xs ${error ? 'text-danger' : 'text-muted'}`}>{error || hint}</p>}
    </div>
  );
}
