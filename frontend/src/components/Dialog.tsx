import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  /** Called when the user closes it, also with the Escape key. Stop rendering it then. */
  onClose: () => void;
  /** While something is being sent, Escape must not hide how it ends. */
  isBusy?: boolean;
  children: ReactNode;
}

/**
 * A modal dialog, open for as long as it is rendered. The browser's own <dialog> keeps the
 * focus inside, makes the page behind it inert and returns the focus afterwards.
 */
export function Dialog({ title, onClose, isBusy = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, so that close() runs while the dialog is still in the page. Only then
  // does the browser put the focus back on the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function handleClose() {
    // The event arrives late. StrictMode has reopened the dialog by then, so check.
    if (!ref.current?.open) onClose();
  }

  return (
    <dialog
      ref={ref}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-dialog bg-card p-5 text-ink backdrop:bg-ink/60 sm:p-6"
      aria-labelledby={titleId}
      onClose={handleClose}
      onCancel={(cancel) => {
        if (isBusy) cancel.preventDefault();
      }}
    >
      <h2 id={titleId} className="text-title font-semibold wrap-anywhere condensed">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
