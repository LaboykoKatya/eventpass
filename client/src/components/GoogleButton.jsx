import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';

const SRC = 'https://accounts.google.com/gsi/client';
let loading;
const loadScript = () => (loading ??= new Promise((resolve, reject) => {
  const s = Object.assign(document.createElement('script'), { src: SRC, async: true, onload: resolve });
  s.onerror = () => { loading = undefined; s.remove(); reject(new Error('Не вдалося завантажити Google')); };
  document.head.appendChild(s);
}));

// Офіційна кнопка Google. Якщо GOOGLE_CLIENT_ID не задано на сервері, нічого не показує.
export default function GoogleButton({ onCredential }) {
  const box = useRef(null);
  const handler = useRef(onCredential);
  const [clientId, setClientId] = useState('');

  useEffect(() => { handler.current = onCredential; });
  useEffect(() => { api('/auth/config').then((d) => setClientId(d.googleClientId)).catch(() => {}); }, []);
  useEffect(() => {
    if (!clientId) return;
    loadScript().then(() => {
      if (!box.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => handler.current(r.credential) });
      window.google.accounts.id.renderButton(box.current, {
        theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'uk',
        width: Math.min(box.current.offsetWidth, 400),
      });
    }).catch(() => {});
  }, [clientId]);

  if (!clientId) return null;
  return (
    <div className="mt-4 flex flex-col gap-3">
      <p className="text-center text-xs text-muted">або</p>
      <div ref={box} className="flex min-h-10 w-full justify-center" />
    </div>
  );
}
