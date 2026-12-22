// Чотирипроменева зірка-спалах — фірмовий знак EventPass (логотип, головна, підвал, порожні стани)
export default function Star({ className = 'size-6', color = 'currentColor' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M32 0c2.4 17.5 12.5 27.6 32 32-19.5 4.4-29.6 14.5-32 32-2.4-17.5-12.5-27.6-32-32C19.5 27.6 29.6 17.5 32 0z" fill={color} />
    </svg>
  );
}
