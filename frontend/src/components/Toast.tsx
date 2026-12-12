import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

const VISIBLE_MS = 8_000;

const ToastContext = createContext<(message: string) => void>(() => {
  throw new Error('useToast needs a ToastProvider above it.');
});

/** Shows a short message that something worked. It goes away by itself. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  // An object, so showing the same text twice starts the time again.
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const show = useCallback((message: string) => setToast({ message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {/* Always present, so screen readers announce the text when it appears. */}
      <div role="status" className="fixed inset-x-4 bottom-4 sm:left-auto sm:max-w-md">
        {toast && (
          <div className="flex items-center justify-between gap-2 rounded-control bg-ink py-1 pr-1 pl-4 font-medium text-card">
            <p className="min-w-0 py-2 wrap-anywhere">{toast.message}</p>
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-control px-3 underline underline-offset-4 transition-colors hover:bg-ink-hover focus-visible:-outline-offset-4 focus-visible:outline-card"
              onClick={() => setToast(null)}
            >
              Close
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
