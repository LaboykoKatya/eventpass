// Тонка обгортка над fetch: базовий шлях, JWT-токен, JSON, помилки українською
const TOKEN_KEY = 'eventpass_token';

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* приватний режим */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* */ } },
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api(path, { method = 'GET', body, query } = {}) {
  let url = '/api' + path;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') params.set(k, v);
    const qs = params.toString();
    if (qs) url += '?' + qs;
  }
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Немає з’єднання з сервером. Перевірте інтернет і спробуйте ще раз');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || `Помилка ${res.status}`, data.details);
  return data;
}

// Завантаження файлу (тіло запиту — сам файл, не JSON)
export async function apiUpload(path, blob) {
  const headers = { 'Content-Type': blob.type, Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch('/api' + path, { method: 'POST', headers, body: blob });
  } catch {
    throw new ApiError(0, 'Немає з’єднання з сервером. Перевірте інтернет і спробуйте ще раз');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || `Помилка ${res.status}`);
  return data;
}

// Завантаження файлу з авторизацією як Blob (наприклад, фото документа для адміністратора)
export async function apiBlob(path) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api' + path, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.message || `Помилка ${res.status}`);
  }
  return res.blob();
}
