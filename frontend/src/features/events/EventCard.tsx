import { useId } from 'react';
import type { Category, Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { availabilityOf, type Availability } from '../../lib/eventAvailability';
import { formatStart } from '../../lib/dates';
import { formatPrice } from '../../lib/money';

// Whole class names, because Tailwind finds them by reading the source.
const STUB_COLOUR: Record<Category, string> = {
  concert: 'bg-concert',
  conference: 'bg-conference',
  sports: 'bg-sports',
  theatre: 'bg-theatre',
};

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

/** One event, as a ticket: the date on the stub and the rest on the body. */
export function EventCard({ event, now, onBook }: EventCardProps) {
  const start = formatStart(event.starts_at);
  const seats = event.seats_available;
  const closed = CLOSED[availabilityOf(event, now)];
  const reasonId = useId();
  return (
    <li className="ticket-edge flex">
      <div
        className={`flex w-28 shrink-0 flex-col items-center rounded-l-ticket px-3 py-4 text-center text-card perforated-r condensed ${closed ? 'bg-void' : STUB_COLOUR[event.category]}`}
      >
        <span className="font-medium">{start.weekday}</span>
        <span className="text-date font-semibold">{start.day}</span>
        <span className="font-medium whitespace-nowrap">{start.monthAndYear}</span>
        <span className="mt-auto pt-3 text-meta font-semibold uppercase">{event.category}</span>
      </div>
      <div className="flex min-w-0 grow flex-col rounded-r-ticket bg-card py-4 pr-4 pl-5 perforated-l">
        <h2 className="text-title font-semibold break-words condensed">{event.name}</h2>
        <p className="mt-1 text-secondary">{event.venue}</p>
        <p className="mt-1 text-meta font-medium">{start.time}</p>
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
            className={buttonStyles.primary}
            disabled={closed !== undefined}
            onClick={() => onBook(event)}
            aria-describedby={closed && reasonId}
          >
            {closed?.label ?? 'Book tickets'}
          </button>
        </div>
      </div>
    </li>
  );
}
