import type { Category, Event } from '../../api/types';
import { formatStart } from '../../lib/dates';
import { formatPrice } from '../../lib/money';

// Whole class names, because Tailwind finds them by reading the source.
const STUB_COLOUR: Record<Category, string> = {
  concert: 'bg-concert',
  conference: 'bg-conference',
  sports: 'bg-sports',
  theatre: 'bg-theatre',
};

/** One event, as a ticket: the date on the stub and the rest on the body. */
export function EventCard({ event }: { event: Event }) {
  const start = formatStart(event.starts_at);
  const seats = event.seats_available;
  return (
    <li className="ticket-edge flex">
      <div
        className={`flex w-28 shrink-0 flex-col items-center rounded-l-ticket px-3 py-4 text-center text-card perforated-r condensed ${STUB_COLOUR[event.category]}`}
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
        {/* Pinned to the bottom, so a row of cards lines up. */}
        <div className="mt-auto pt-4">
          <p className="text-figure font-semibold">{formatPrice(event.price_paise)}</p>
          <p className="text-meta text-muted">
            {seats === 1 ? '1 seat left' : `${seats} seats left`}
          </p>
        </div>
      </div>
    </li>
  );
}
