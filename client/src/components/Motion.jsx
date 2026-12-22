import { useEffect, useRef } from 'react';
import Star from './Star';

// Блок, що плавно з'являється, коли його прокручують у полі зору.
// delay — затримка в мс (для карток у сітці: 0, 90, 180…), щоб вони виринали по черзі.
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = () => el.classList.add('is-visible');
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { show(); obs.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    obs.observe(el);
    // Запасний варіант для друку та знімків сторінки
    const fallback = setTimeout(show, 4000);
    window.addEventListener('beforeprint', show, { once: true });
    return () => { obs.disconnect(); clearTimeout(fallback); };
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }} {...props}>
      {children}
    </Tag>
  );
}

// Рядок, що безкінечно біжить (зупиняється під курсором). Вміст дублюється для безшовного циклу.
export function Marquee({ items, className = '' }) {
  const row = (
    <span className="flex shrink-0 items-center">
      {items.map((t) => (
        <span key={t} className="flex items-center">
          <span className="px-6 font-display text-3xl font-semibold uppercase sm:text-5xl">{t}</span>
          <Star className="size-5 shrink-0 sm:size-7" color="var(--color-accent)" />
        </span>
      ))}
    </span>
  );
  return (
    <div className={`marquee overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] ${className}`} aria-hidden>
      <div className="marquee-track flex w-max">{row}{row}</div>
    </div>
  );
}
