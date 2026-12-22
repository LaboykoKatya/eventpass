import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Field from '../components/Field';
import Button from '../components/Button';
import AuthScene from '../components/AuthScene';
import GoogleButton from '../components/GoogleButton';

function AuthShell({ title, subtitle, children, footer, word }) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[36px] bg-card ring-1 ring-line md:grid-cols-2">
      <AuthScene word={word} title="Ваш квиток — у телефоні"
        text="Обирайте місця на схемі залу, оплачуйте за хвилину й проходьте на вході за QR-кодом." />
      <div className="flex flex-col justify-center p-6 sm:p-10">
        <h1 className="text-4xl font-semibold">{title}</h1>
        <p className="mt-1 mb-6 text-muted">{subtitle}</p>
        {children}
        <p className="mt-6 text-sm text-muted">{footer}</p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const goHome = (user) => {
    const home = { organizer: '/organizer', controller: '/scanner', admin: '/admin' }[user.role] || '/';
    navigate(location.state?.from || home, { replace: true });
  };

  async function google(credential) {
    setError(null);
    try { goHome(await loginWithGoogle(credential)); } catch (err) { setError(err.message); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      goHome(await login(form.email, form.password));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell word="ВХІД" title="Вхід" subtitle="Увійдіть, щоб купувати квитки і бачити свої замовлення"
      footer={<>Немає акаунта? <Link to="/register" className="font-semibold text-ink underline">Зареєструйтеся</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="E-mail" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Пароль" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button type="submit" size="lg" loading={busy}>Увійти</Button>
      </form>
      <GoogleButton onCredential={google} />
      <details className="mt-6 rounded-2xl bg-paper p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Демо-акаунти</summary>
        <ul className="mt-2 flex flex-col gap-1 text-muted">
          {[['buyer@eventpass.ua', 'покупець'], ['organizer@eventpass.ua', 'організатор'], ['controller@eventpass.ua', 'контролер'], ['admin@eventpass.ua', 'адміністратор']].map(([email, role]) => (
            <li key={email}>
              <button type="button" className="underline hover:text-ink" onClick={() => setForm({ email, password: 'eventpass123' })}>{email}</button> — {role}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-muted">Пароль для всіх: eventpass123</p>
      </details>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', city: '', role: 'buyer' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function google(credential) {
    setError(null);
    try {
      const user = await loginWithGoogle(credential, form.role);
      navigate(user.role === 'organizer' ? '/organizer' : '/', { replace: true });
    } catch (err) { setError(err.message); }
  }

  async function submit(e) {
    e.preventDefault();
    if (form.password.length < 6) return setError('Пароль має містити щонайменше 6 символів');
    setBusy(true);
    setError(null);
    try {
      const user = await register(form);
      navigate(user.role === 'organizer' ? '/organizer' : '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell word="ПРИВІТ" title="Реєстрація" subtitle="Акаунт потрібен, щоб зберігати квитки та історію замовлень"
      footer={<>Уже маєте акаунт? <Link to="/login" className="font-semibold text-ink underline">Увійдіть</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Ім'я" autoComplete="name" required value={form.name} onChange={set('name')} />
        <Field label="E-mail" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        <Field label="Пароль" type="password" autoComplete="new-password" hint="Щонайменше 6 символів" required value={form.password} onChange={set('password')} />
        <Field label="Місто" hint="Покажемо події поблизу" value={form.city} onChange={set('city')} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">Я хочу</legend>
          {[['buyer', 'купувати квитки'], ['organizer', 'продавати квитки на свої події']].map(([v, l]) => (
            <label key={v} className="flex items-center gap-2 text-[15px]">
              <input type="radio" name="role" value={v} checked={form.role === v} onChange={set('role')} className="size-4 accent-ink" />{l}
            </label>
          ))}
        </fieldset>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button type="submit" size="lg" loading={busy}>Створити акаунт</Button>
      </form>
      <GoogleButton onCredential={google} />
    </AuthShell>
  );
}
