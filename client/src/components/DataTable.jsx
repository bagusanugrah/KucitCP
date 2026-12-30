import React, { useMemo, useState } from 'react';
import { Search, Loader2, Inbox } from 'lucide-react';

export default function DataTable({
  columns,
  rows,
  loading = false,
  searchPlaceholder = 'Search...',
  emptyText = 'No data found on this server yet.',
  actions,
  rowKey,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows || [];
    return (rows || []).filter((row) =>
      JSON.stringify(row).toLowerCase().includes(q)
    );
  }, [rows, query]);

  return (
    <div className="kucit-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="kucit-input pl-9 py-2 text-xs"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>{filtered.length} item</span>
          {actions}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap ${
                    c.align === 'right' ? 'text-right' : ''
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center">
                  <div className="inline-flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                    Loading data from server via SSH...
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center">
                  <Inbox className="w-8 h-8 mx-auto text-[var(--text-muted)]/50 mb-2" />
                  <p className="text-sm text-[var(--text-muted)]">{emptyText}</p>
                </td>
              </tr>
            ) : (
              filtered.map((row, idx) => (
                <tr
                  key={rowKey ? rowKey(row, idx) : idx}
                  className="hover:bg-[var(--bg-surface-2)]/40 transition-colors"
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-4 py-3 align-middle ${c.align === 'right' ? 'text-right' : ''} ${c.className || ''}`}
                    >
                      {c.render ? c.render(row) : row[c.key] ?? '-'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
