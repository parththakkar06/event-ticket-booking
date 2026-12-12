import { useEffect, useRef } from 'react';
import type { Booking } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { Ticket } from '../../components/Ticket';
import { formatStartLine } from '../../lib/dates';
import { formatPrice } from '../../lib/money';
import { countTickets } from '../../lib/tickets';

const STATUS = { confirmed: 'Confirmed', cancelled: 'Cancelled' };

interface BookingCardProps {
  booking: Booking;
  onCancel: (booking: Booking) => void;
  /** Its Cancel button, which had the focus, is gone, so the heading takes the focus. */
  lostItsButton: boolean;
}

/** One booking, with the event as it was when it was booked. */
export function BookingCard({ booking, onCancel, lostItsButton }: BookingCardProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (lostItsButton) heading.current?.focus();
  }, [lostItsButton]);

  const isCancelled = booking.status === 'cancelled';
  return (
    <Ticket event={booking.event} headingRef={heading} isVoid={isCancelled} isTorn={isCancelled}>
      <p className="mt-1 text-meta text-muted">Booked {formatStartLine(booking.booked_at)}</p>
      {booking.status === 'confirmed' && !booking.can_cancel && (
        <p className="mt-3 text-meta text-secondary">Cancelling closed when the event started.</p>
      )}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-4">
        <div>
          <p className="font-semibold">{STATUS[booking.status]}</p>
          <p className="text-meta text-muted">
            {countTickets(booking.tickets)}, {formatPrice(booking.total_price_paise)}
          </p>
        </div>
        {booking.can_cancel && (
          <button
            type="button"
            className={buttonStyles.secondary}
            onClick={() => onCancel(booking)}
          >
            Cancel booking
          </button>
        )}
      </div>
    </Ticket>
  );
}
