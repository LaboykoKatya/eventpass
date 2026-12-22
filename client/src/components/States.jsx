import Button from './Button';
import Star from './Star';

// Стани завантаження, помилки та порожнього списку — однакові на всіх сторінках
export function Loader({ label = 'Завантаження' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-ink" aria-hidden />
      {label}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-card p-6 text-center ring-1 ring-line" role="alert">
      <p className="font-semibold">{error?.status === 404 ? 'Сторінку не знайдено' : 'Не вдалося завантажити дані'}</p>
      <p className="mt-1 text-sm text-muted">{error?.message}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>Спробувати ще раз</Button>}
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-ink/25 p-10 text-center">
      <Star className="mb-3 size-6" color="var(--color-accent)" />
      <p className="font-display text-xl font-semibold uppercase">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// eyebrow — маленька мітка розділу над заголовком («/ Кабінет»)
export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-4xl font-semibold sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
