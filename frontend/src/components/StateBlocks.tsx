type ArticleProps = { label: string; value: React.ReactNode; hint?: string; tone?: 'default' | 'danger' | 'warning' };

export function StatCard({ label, value, hint, tone = 'default' }: ArticleProps) {
  return (
    <article className="bg-white p-3.5">
      <p className="micro">{label}</p>
      <p className={'num mt-1.5 font-heading text-[22px] font-extrabold leading-none ' + (tone === 'danger' ? 'text-red-600' : tone === 'warning' ? 'text-mustard-dark' : '')}>{value}</p>
      {hint && <p className="mt-1.5 text-[11px] font-light text-mist">{hint}</p>}
    </article>
  );
}

export function StatStrip({ children }: { children: React.ReactNode }) {
  return <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">{children}</section>;
}

export function EmptyState({ title = 'Belum ada data', text, action }: { title?: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-canvas/50 px-6 py-8 text-center">
      <svg className="pointer-events-none absolute -right-3 -top-3 h-16 w-16 text-royal/[.07]" aria-hidden="true"><use href="#ta-tile-4" /></svg>
      <svg className="h-14 w-16 text-royal/25" aria-hidden="true"><use href="#ta-bloom5" /></svg>
      <p className="mt-2.5 font-heading text-[13px] font-bold">{title}</p>
      {text && <p className="mt-0.5 max-w-sm text-[11px] font-light text-mist">{text}</p>}
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-7 w-full" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50/60 px-4 py-6 text-center" role="alert">
      <i className="fa-solid fa-triangle-exclamation text-[18px] text-red-600" />
      <p className="max-w-md text-[12.5px] font-medium text-red-800">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          <i className="fa-solid fa-rotate-right text-[11px]" /> Coba lagi
        </button>
      )}
    </div>
  );
}
