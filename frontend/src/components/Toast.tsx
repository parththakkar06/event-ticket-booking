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
          <p className="rounded-control bg-ink px-4 py-3 font-medium text-card">{toast.message}</p>
        )}
      </div>
    </ToastContext>
  );
}
