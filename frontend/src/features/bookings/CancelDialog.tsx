import { useCancelBooking } from '../../api/bookings';
import type { Booking } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { Dialog } from '../../components/Dialog';
import { DialogError } from '../../components/DialogError';
import { useToast } from '../../components/Toast';
import { countTickets } from '../../lib/tickets';

interface CancelDialogProps {
  booking: Booking;
  onClose: () => void;
  onCancelled: () => void;
}

export function CancelDialog({ booking, onClose, onCancelled }: CancelDialogProps) {
  const cancel = useCancelBooking();
  const showToast = useToast();
  const tickets = `${countTickets(booking.tickets)} for ${booking.event.name}`;

  function confirm() {
    cancel.mutate(booking.id, {
      onSuccess: () => {
        showToast(`Cancelled your ${tickets}.`);
        onClose();
        onCancelled();
      },
    });
  }

  return (
    <Dialog title="Cancel this booking?" onClose={onClose} isBusy={cancel.isPending}>
      <p className="mt-3 break-words">This gives up your {tickets}. It can’t be undone.</p>
      {cancel.error && (
        <div className="mt-4">
          <DialogError error={cancel.error} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          className={buttonStyles.secondary}
          disabled={cancel.isPending}
          onClick={onClose}
        >
          {booking.can_cancel ? 'Keep booking' : 'Close'}
        </button>
        {booking.can_cancel && (
          <button
            type="button"
            className={buttonStyles.primary}
            disabled={cancel.isPending}
            onClick={confirm}
          >
            {cancel.isPending ? 'Cancelling…' : 'Cancel booking'}
          </button>
        )}
      </div>
    </Dialog>
  );
}
