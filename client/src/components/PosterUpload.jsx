import { useRef, useState } from 'react';
import { apiUpload } from '../api/client';
import { compressImage, formatBytes } from '../utils/imageCompress';
import Poster from './Poster';
import Button from './Button';

// Постер події: завантаження фото з комп'ютера (зі стисненням у браузері) або посилання.
// Попередній перегляд одразу показує, як постер виглядатиме в афіші.
export default function PosterUpload({ event, value, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);

  async function handleFile(file) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const { blob, width, height, originalSize } = await compressImage(file);
      const res = await apiUpload('/images', blob);
      onChange(res.url);
      setInfo(`Стиснуто з ${formatBytes(originalSize)} до ${formatBytes(blob.size)}, ${width}×${height} px`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="grid gap-4 md:col-span-2 md:grid-cols-[1.2fr_1fr]">
      <div
        className={`group relative aspect-[16/10] overflow-hidden rounded-3xl ring-2 transition-colors ${dragging ? 'ring-accent' : 'ring-transparent'}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}
      >
        <Poster event={{ ...event, posterUrl: value }} className="absolute inset-0" />
        {busy && <div className="absolute inset-0 grid place-items-center bg-ink/60 text-sm font-semibold text-white">Стискаємо й завантажуємо…</div>}
        {!busy && <p className="absolute right-3 bottom-3 rounded-full bg-ink/70 px-3 py-1 text-[11px] text-white">Перетягніть фото сюди</p>}
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-ink-soft uppercase">Постер</p>
        <p className="text-sm text-muted">
          Фото автоматично стискається до 1600 px і тонується у фірмові кольори афіші. Без фото буде показано згенеровану заставку.
          Не використовуйте фото людей без їхньої згоди та чужі афіші.
        </p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="poster-file"
          onChange={(e) => handleFile(e.target.files[0])} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="dark" loading={busy} onClick={() => input.current?.click()}>
            {value ? 'Замінити фото' : 'Завантажити фото'}
          </Button>
          {value && <Button type="button" variant="outline" onClick={() => { onChange(''); setInfo(null); }}>Прибрати</Button>}
        </div>
        {info && <p className="text-sm text-ok" role="status">{info}</p>}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Або вставити посилання на зображення</summary>
          <input type="url" placeholder="https://" value={value.startsWith('/api/') ? '' : value} onChange={(e) => onChange(e.target.value)}
            className="mt-2 h-10 w-full rounded-xl border border-line bg-card px-3 outline-none focus:border-ink" aria-label="Посилання на постер" />
        </details>
      </div>
    </div>
  );
}
