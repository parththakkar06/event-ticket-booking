import type { Event } from '../api/types';

export type Availability = 'open' | 'soldOut' | 'started';

/** Whether an event can be booked. The server decides again on every booking (A14). */
export function availabilityOf(event: Event, now: Date): Availability {
  if (now >= new Date(event.starts_at)) return 'started';
  return event.seats_available === 0 ? 'soldOut' : 'open';
}
