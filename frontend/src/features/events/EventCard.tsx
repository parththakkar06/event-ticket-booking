import type { Event } from '../../api/types';
import { formatStart } from '../../lib/dates';
import { formatPrice } from '../../lib/money';

/** One event, as a ticket: the date on the stub and the rest on the body. */
export function EventCard({ event }: { event: Event }) {
  const start = formatStart(event.starts_at);
  const seats = event.seats_available;
  return (
    <li>
      <div>
        <span>{start.weekday}</span>
        <span>{start.day}</span>
        <span>{start.monthAndYear}</span>
        <span>{event.category}</span>
      </div>
      <div>
        <h2>{event.name}</h2>
        <p>{event.venue}</p>
        <p>{start.time}</p>
        <p>{formatPrice(event.price_paise)}</p>
        <p>{seats === 1 ? '1 seat left' : `${seats} seats left`}</p>
      </div>
    </li>
  );
}
