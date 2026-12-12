import { http, HttpResponse } from 'msw';
import type { Booking, Event, EventPage } from '../api/types';
import { server } from './server';

/** An upcoming concert, with any fields replaced. */
export function anEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: '6759a0aac2a4b81e2f3d4b01',
    code: 'MONSOON-RAGA',
    name: 'Monsoon Raga',
    venue: 'Shanmukhananda Hall, Mumbai',
    category: 'concert',
    starts_at: '2099-12-20T13:30:00Z',
    price_paise: 120000,
    seats_available: 34,
    ...overrides,
  };
}

export function eventPage(items: Event[], page: Partial<EventPage> = {}): EventPage {
  return { items, total: items.length, limit: 12, offset: 0, ...page };
}

/** Answers both event lists with `page` and records the path and query of each request. */
export function serveEvents(page: EventPage) {
  const requests: string[] = [];
  const answer = ({ request }: { request: Request }) => {
    const { pathname, search } = new URL(request.url);
    requests.push(pathname + search);
    return HttpResponse.json(page);
  };
  server.use(
    http.get('http://api.test/api/events', answer),
    http.get('http://api.test/api/events/search', answer),
  );
  return requests;
}

/** A confirmed booking for `event`, as the API answers a successful booking. */
export function aBooking(event: Event, tickets: number): Booking {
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
  };
}
