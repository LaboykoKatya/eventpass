import { HttpError } from '../utils/http.js';

// Узгодження числівника з іменником: 1 символ, 3 символи, 5 символів
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
const chars = (n) => `${n} ${plural(n, 'символ', 'символи', 'символів')}`;

// Проста декларативна валідація тіла запиту.
// rules: { поле: { required, type: 'string'|'number'|'email', min, max, oneOf } }
export const validateBody = (rules) => (req, res, next) => {
  const errors = [];
  const body = req.body || {};
  for (const [field, r] of Object.entries(rules)) {
    let v = body[field];
    if (v === undefined || v === null || v === '') {
      if (r.required) errors.push(`Поле «${r.label || field}» обов'язкове`);
      continue;
    }
    if (r.type === 'string' || r.type === 'email') {
      if (typeof v !== 'string') { errors.push(`«${r.label || field}» має бути текстом`); continue; }
      v = v.trim();
      if (r.min && v.length < r.min) errors.push(`«${r.label || field}» — щонайменше ${chars(r.min)}`);
      if (r.max && v.length > r.max) errors.push(`«${r.label || field}» — не більше ${chars(r.max)}`);
      if (r.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors.push('Некоректна адреса e-mail');
    }
    if (r.type === 'number') {
      v = Number(v);
      if (Number.isNaN(v)) errors.push(`«${r.label || field}» має бути числом`);
      else {
        if (r.min !== undefined && v < r.min) errors.push(`«${r.label || field}» не менше ${r.min}`);
        if (r.max !== undefined && v > r.max) errors.push(`«${r.label || field}» не більше ${r.max}`);
      }
    }
    if (r.oneOf && !r.oneOf.includes(v)) errors.push(`«${r.label || field}» має недопустиме значення`);
    body[field] = v;
  }
  if (errors.length) return next(new HttpError(400, errors[0], errors));
  next();
};
