import { createContext, useCallback, useContext, useState } from 'react';

type Tone = 'sukses' | 'gagal' | 'info';
type ToastItem = { id: number; msg: string; tone: Tone };
type ToastFn = (msg: string, tone?: Tone) => void;

const ToastContext = createContext<ToastFn>(() => undefined);

let seq = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback<ToastFn>((msg, tone = 'sukses') => {
    const id = ++seq;
    setItems(list => [...list, { id, msg, tone }]);
    setTimeout(() => setItems(list => list.filter(x => x.id !== id)), 3600);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[70] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
        {items.map(it => (
          <div
            key={it.id}
            role="status"
            className={
              'toast-item pointer-events-auto flex w-full items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-[12.5px] font-medium text-white shadow-[0_12px_32px_-10px_rgba(12,93,37,.45)] ' +
              (it.tone === 'gagal' ? 'bg-red-700' : it.tone === 'info' ? 'bg-ink' : 'bg-royal')
            }
          >
            <i
              className={
                'mt-0.5 text-[13px] ' +
                (it.tone === 'gagal' ? 'fa-solid fa-circle-exclamation text-red-200' : it.tone === 'info' ? 'fa-solid fa-circle-info text-mustard' : 'fa-solid fa-circle-check text-kelly')
              }
            />
            <span className="flex-1">{it.msg}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastFn {
  return useContext(ToastContext);
}
