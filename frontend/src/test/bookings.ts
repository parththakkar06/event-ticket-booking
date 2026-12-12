import { http, HttpResponse } from 'msw';
import type { Booking, BookingPage, Event } from '../api/types';
import { server } from './server';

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

export function bookingPage(items: Booking[], page: Partial<BookingPage> = {}): BookingPage {
  return { items, total: items.length, limit: 12, offset: 0, ...page };
}

/** Answers the user's bookings with `page` and records the query of each request. */
export function serveBookings(page: BookingPage) {
  const queries: string[] = [];
  server.use(
    http.get('http://api.test/api/bookings/me', ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json(page);
    }),
  );
  return queries;
}
