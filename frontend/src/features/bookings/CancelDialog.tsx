import { useCancelBooking } from '../../api/bookings';
import type { Booking } from '../../api/types';
import { ConfirmDialog } from '../../components/ConfirmDialog';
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
    <ConfirmDialog
      title="Cancel this booking?"
      labels={{ confirm: 'Cancel booking', sending: 'Cancelling…', keep: 'Keep booking' }}
      request={cancel}
      canConfirm={booking.can_cancel}
      onConfirm={confirm}
      onClose={onClose}
    >
      This gives up your {tickets}. It can’t be undone.
    </ConfirmDialog>
  );
}
