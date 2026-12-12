import type { Booking, Event } from '../api/types';

/** A confirmed booking for `event`, with any fields replaced. */
export function aBooking(event: Event, tickets: number, overrides: Partial<Booking> = {}): Booking {
  const { code, name, venue, category, starts_at } = event;
  return {
    id: '6759a0aac2a4b81e2f3d4c01',
    event_id: event.id,
    event: { code, name, venue, category, starts_at },
    tickets,
    unit_price_paise: event.price_paise,
    total_price_paise: event.price_paise * tickets,
    status: 'confirmed',
    booked_at: '2026-12-12T11:00:00Z',
    cancelled_at: null,
    can_cancel: true,
    ...overrides,
  };
}
