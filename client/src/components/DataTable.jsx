import { useMemo, useState } from 'react';

// Таблиця з сортуванням за клацанням на заголовок.
// Використовується: події організатора, продажі за секторами, користувачі та модерація в адмін-панелі.
//
// columns: [{ key, label, render?(row), sortValue?(row), align? }]
export default function DataTable({ columns, rows, rowKey = 'id', empty = 'Даних поки немає' }) {
  const [sort, setSort] = useState({ key: null, dir: 1 });

  const sorted = useMemo(() => {
    if (!sort.key) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const value = col.sortValue || ((r) => r[col.key]);
    return [...rows].sort((a, b) => {
      const x = value(a), y = value(b);
      return (typeof x === 'string' ? x.localeCompare(y, 'uk') : x - y) * sort.dir;
    });
  }, [rows, sort, columns]);

  const toggle = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }));

  if (rows.length === 0) return <p className="rounded-3xl bg-card p-6 text-center text-muted ring-1 ring-line">{empty}</p>;

  return (
    <div className="overflow-x-auto rounded-3xl bg-card ring-1 ring-line">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`px-4 py-3 font-semibold whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''}`}
                aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                {c.sortable === false ? c.label : (
                  <button type="button" onClick={() => toggle(c.key)} className="inline-flex items-center gap-1 hover:text-ink">
                    {c.label}
                    <span className="text-[10px]" aria-hidden>{sort.key === c.key ? (sort.dir === 1 ? '▲' : '▼') : ''}</span>
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map((r) => (
            <tr key={r[rowKey]} className="hover:bg-paper/60">
              {columns.map((c) => (
                <td key={c.key} className={`px-4 py-3 align-middle ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                  {c.render ? c.render(r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
