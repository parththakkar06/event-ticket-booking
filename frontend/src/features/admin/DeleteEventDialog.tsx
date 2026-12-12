import { isFinalRefusal } from '../../api/errors';
import { useDeleteEvent } from '../../api/events';
import type { Event } from '../../api/types';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../components/Toast';

interface DeleteEventDialogProps {
  event: Event;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteEventDialog({ event, onClose, onDeleted }: DeleteEventDialogProps) {
  const deletion = useDeleteEvent();
  const showToast = useToast();

  function confirm() {
    deletion.mutate(event.id, {
      onSuccess: () => {
        showToast(`Deleted ${event.name}.`);
        onClose();
        onDeleted();
      },
    });
  }

  return (
    <ConfirmDialog
      title="Delete this event?"
      labels={{ confirm: 'Delete event', sending: 'Deleting…', keep: 'Keep event' }}
      request={deletion}
      canConfirm={!isFinalRefusal(deletion.error)}
      onConfirm={confirm}
      onClose={onClose}
    >
      This deletes {event.name} ({event.code}). It can’t be undone.
    </ConfirmDialog>
  );
}
