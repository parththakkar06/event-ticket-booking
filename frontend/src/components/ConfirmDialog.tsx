import type { ReactNode } from 'react';
import { buttonStyles } from './buttonStyles';
import { Dialog } from './Dialog';
import { SubmitError } from './SubmitError';

interface ConfirmDialogProps {
  title: string;
  /** What will happen, naming the thing it happens to. */
  children: ReactNode;
  labels: { confirm: string; sending: string; keep: string };
  request: { isPending: boolean; error: Error | null };
  /** False once the server has refused for good. Only closing is left then. */
  canConfirm: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks before something that can't be undone. */
export function ConfirmDialog({
  title,
  children,
  labels,
  request: { isPending, error },
  canConfirm,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} onClose={onClose} isBusy={isPending}>
      <p className="mt-3 wrap-anywhere">{children}</p>
      {error && (
        <div className="mt-4">
          <SubmitError error={error} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          className={buttonStyles.secondary}
          disabled={isPending}
          onClick={onClose}
        >
          {canConfirm ? labels.keep : 'Close'}
        </button>
        {canConfirm && (
          <button
            type="button"
            className={buttonStyles.primary}
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending ? labels.sending : labels.confirm}
          </button>
        )}
      </div>
    </Dialog>
  );
}
