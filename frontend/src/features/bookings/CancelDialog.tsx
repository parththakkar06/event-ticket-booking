import type { Booking } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { Dialog } from '../../components/Dialog';
import { countTickets } from '../../lib/tickets';

interface CancelDialogProps {
  booking: Booking;
  onClose: () => void;
}

export function CancelDialog({ booking, onClose }: CancelDialogProps) {
  const tickets = `${countTickets(booking.tickets)} for ${booking.event.name}`;
  return (
    <Dialog title="Cancel this booking?" onClose={onClose}>
      <p className="mt-3 break-words">This gives up your {tickets}. It can’t be undone.</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className={buttonStyles.secondary} onClick={onClose}>
          Keep booking
        </button>
        <button type="button" className={buttonStyles.primary}>
          Cancel booking
        </button>
      </div>
    </Dialog>
  );
}
