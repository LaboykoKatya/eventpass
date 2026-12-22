export const CATEGORY_LABELS = {
  concert: 'Концерти',
  theatre: 'Театр',
  standup: 'Стендап',
  conference: 'Конференції',
  festival: 'Фестивалі',
  kids: 'Дітям',
};

export const ROLE_LABELS = {
  buyer: 'Покупець',
  organizer: 'Організатор',
  controller: 'Контролер',
  admin: 'Адміністратор',
};

export const FARE_LABELS = {
  full: 'Повний',
  student: 'Студентський',
  pensioner: 'Пенсійний',
  military: 'Для військових',
};

// Документ, який треба показати на вході для пільгового квитка
export const FARE_DOCS = {
  student: 'студентський квиток',
  pensioner: 'пенсійне посвідчення',
  military: 'військовий квиток або посвідчення УБД',
};

// Статуси заявок на пільгу
export const BENEFIT_STATUS = {
  pending: ['На розгляді', 'warn'],
  approved: ['Підтверджено', 'ok'],
  rejected: ['Відхилено', 'danger'],
  revoked: ['Скасовано', 'danger'],
  expired: ['Термін минув', 'neutral'],
};

export const STATUS_LABELS = {
  draft: 'Чернетка',
  pending: 'На модерації',
  published: 'Опубліковано',
  rejected: 'Відхилено',
  cancelled: 'Скасовано',
  active: 'Активний',
  used: 'Використано',
  refunded: 'Повернено',
  paid: 'Оплачено',
  partially_refunded: 'Частково повернено',
  spent: 'Використано',
  expired: 'Термін минув',
};

export const STATUS_TONES = {
  draft: 'neutral', pending: 'warn', published: 'ok', rejected: 'danger', cancelled: 'danger',
  active: 'ok', used: 'neutral', refunded: 'danger', paid: 'ok', partially_refunded: 'warn', spent: 'neutral', expired: 'danger',
};

const money = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 });
export const formatPrice = (n) => `${money.format(n)} грн`;

export const formatDate = (d, opts = {}) =>
  new Date(d).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', ...opts });

export const formatTime = (d) => new Date(d).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

export const formatDateTime = (d) => `${formatDate(d, { year: 'numeric' })}, ${formatTime(d)}`;

export const weekday = (d) => new Date(d).toLocaleDateString('uk-UA', { weekday: 'short' });

export const percent = (x) => `${Math.round(x * 100)} %`;

export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export const seatsWord = (n) => `${n} ${plural(n, 'місце', 'місця', 'місць')}`;
export const ticketsWord = (n) => `${n} ${plural(n, 'квиток', 'квитки', 'квитків')}`;
