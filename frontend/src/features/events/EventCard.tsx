import { useId } from 'react';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { Ticket } from '../../components/Ticket';
import { availabilityOf, type Availability } from '../../lib/eventAvailability';
import { formatPrice } from '../../lib/money';

/** What replaces "Book tickets" when an event can't be booked. */
const CLOSED: Partial<Record<Availability, { label: string; reason: string }>> = {
  soldOut: {
    label: 'Sold out',
    reason: 'Every seat is booked. Seats reappear here if someone cancels.',
  },
  started: { label: 'Started', reason: 'Booking closed when the event started.' },
};

interface EventCardProps {
  event: Event;
  now: Date;
  onBook: (event: Event) => void;
}

/** One event, as a ticket that can be booked. */
export function EventCard({ event, now, onBook }: EventCardProps) {
  const seats = event.seats_available;
  const closed = CLOSED[availabilityOf(event, now)];
  const reasonId = useId();
  return (
    <Ticket event={event} isVoid={closed !== undefined}>
      {closed && (
        <p id={reasonId} className="mt-3 text-meta text-secondary">
          {closed.reason}
        </p>
      )}
      {/* Pinned to the bottom, so a row of cards lines up. */}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-4">
        <div>
          <p className="text-figure font-semibold">{formatPrice(event.price_paise)}</p>
          <p className="text-meta text-muted">
            {seats === 1 ? '1 seat left' : `${seats} seats left`}
          </p>
        </div>
        <button
          type="button"
          className={`${buttonStyles.primary} w-full @ticket:w-auto`}
          disabled={closed !== undefined}
          onClick={() => onBook(event)}
          aria-describedby={closed && reasonId}
        >
          {closed?.label ?? 'Book tickets'}
        </button>
      </div>
    </Ticket>
  );
}
