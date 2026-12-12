import type { Event } from '../api/types';

export type Availability = 'open' | 'soldOut';

/** Whether an event can be booked. The server decides again on every booking (A14). */
export function availabilityOf(event: Event): Availability {
  return event.seats_available === 0 ? 'soldOut' : 'open';
}
