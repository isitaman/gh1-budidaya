import { useEffect, useMemo, useState } from 'react';
import { EmptyState, ErrorState, LoadingRows } from './StateBlocks';

export type Column<T> = {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  render?: (row: T) => React.ReactNode;
  searchText?: (row: T) => string;
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyText?: string;
  pageSize?: number;
  searchPlaceholder?: string;
  hideSearch?: boolean;
  toolbar?: React.ReactNode;
};

export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error,
  onRetry,
  emptyTitle,
  emptyText,
  pageSize = 10,
  searchPlaceholder = 'Cari…',
  hideSearch = false,
  toolbar
}: Props<T>) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(r =>
      columns.some(c => {
        const text = c.searchText ? c.searchText(r) : c.render ? '' : String((r as Record<string, unknown>)[c.key] ?? '');
        return text.toLowerCase().includes(term);
      })
    );
  }, [rows, columns, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  useEffect(() => { setPage(1); }, [q, rows.length]);

  if (loading) return <LoadingRows />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (!rows.length) return <div className="p-4"><EmptyState title={emptyTitle} text={emptyText} /></div>;

  const start = (page - 1) * pageSize;
  const view = filtered.slice(start, start + pageSize);

  return (
    <div>
      {(!hideSearch || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          {!hideSearch && (
            <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-mist/70" />
              <input
                type="search"
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="input !py-1.5 pl-7 text-[12.5px]"
              />
            </div>
          )}
          {toolbar}
        </div>
      )}
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              {columns.map(c => (
                <th key={c.key} className={c.align === 'right' ? 'num' : c.align === 'center' ? 'text-center' : ''}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map(r => (
              <tr key={rowKey(r)}>
                {columns.map(c => (
                  <td key={c.key} className={(c.align === 'right' ? 'num ' : c.align === 'center' ? 'text-center ' : '') + (c.className || '')}>
                    {c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <div className="p-4"><EmptyState title="Tidak ada hasil" text="Coba kata kunci lain." /></div>
      )}
      {filtered.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-[11.5px] text-mist">
          <span>{start + 1}–{Math.min(start + pageSize, filtered.length)} dari {filtered.length}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" className="btn btn-outline btn-xs" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Sebelumnya</button>
            <span className="px-1 font-semibold text-ink">{page} / {totalPages}</span>
            <button type="button" className="btn btn-outline btn-xs" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Berikutnya</button>
          </div>
        </div>
      )}
    </div>
  );
}
