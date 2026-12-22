import { useEffect, useRef } from 'react';

// Модальне вікно на основі нативного <dialog>: фокус, Esc, затемнення фону — з коробки.
// Використовується для підтвердження повернення, вибору кількості квитків, відхилення події, скасування.
export default function Modal({ open, onClose, title, children, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose?.()}
      className="m-auto w-[min(92vw,460px)] rounded-3xl bg-surface p-0 text-ink shadow-2xl ring-1 ring-white/15 backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-bold">{title}</h2>
            <button type="button" onClick={onClose} className="-mt-1 -mr-2 rounded-md px-2 text-2xl leading-none text-muted hover:text-ink" aria-label="Закрити">×</button>
          </div>
          <div className="text-[15px] leading-relaxed">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
