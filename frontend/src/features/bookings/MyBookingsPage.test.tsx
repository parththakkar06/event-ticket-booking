import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, expect, test } from 'vitest';
import { aBooking, bookingPage, serveBookings } from '../../test/bookings';
import { errorResponse } from '../../test/errorResponse';
import { anEvent } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { asha, logInAs } from '../../test/users';

beforeEach(() => logInAs(asha));

const raga = anEvent({ name: 'Monsoon Raga', price_paise: 120000 });

/** The list item for the booking of the event called `name`. */
async function ticket(name: string) {
  const heading = await screen.findByRole('heading', { name });
  return within(heading.closest('li')!);
}

test('lists each booking with its event, tickets, total and status', async () => {
  const cancelled = aBooking(anEvent({ name: 'Tughlaq' }), 1, {
    id: 'another',
    status: 'cancelled',
    can_cancel: false,
  });
  serveBookings(bookingPage([aBooking(raga, 2), cancelled]));
  renderApp('/bookings');

  const confirmed = await ticket('Monsoon Raga');
  expect(confirmed.getByText('Shanmukhananda Hall, Mumbai')).toBeInTheDocument();
  expect(confirmed.getByText('7:00 pm IST')).toBeInTheDocument();
  expect(confirmed.getByText('Confirmed')).toBeInTheDocument();
  expect(confirmed.getByText('2 tickets, ₹2,400')).toBeInTheDocument();
  expect(confirmed.getByText('Booked Sat, 12 Dec 2026, 4:30 pm IST')).toBeInTheDocument();

  const tughlaq = await ticket('Tughlaq');
  expect(tughlaq.getByText('Cancelled')).toBeInTheDocument();
  expect(tughlaq.getByText('1 ticket, ₹1,200')).toBeInTheDocument();
});

test('says so while loading, when there are none, and how many there are', async () => {
  serveBookings(bookingPage([]));
  const { queryClient } = renderApp('/bookings');
  expect(screen.getByText('Loading bookings…')).toBeInTheDocument();

  expect(await screen.findByRole('heading', { name: 'No bookings yet' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');

  serveBookings(bookingPage([aBooking(raga, 2)]));
  await act(() => queryClient.invalidateQueries());
  expect(await screen.findByText('1 booking')).toBeInTheDocument();
});

test('explains why the bookings didn’t load and offers another try', async () => {
  server.use(
    http.get('http://api.test/api/bookings/me', () =>
      errorResponse(503, { code: 'SERVICE_UNAVAILABLE', message: 'raw server text' }),
    ),
  );
  renderApp('/bookings');

  expect(
    await screen.findByRole('heading', { name: 'We couldn’t load the bookings' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('The service is temporarily unavailable. Try again in a moment.'),
  ).toBeInTheDocument();

  serveBookings(bookingPage([aBooking(raga, 2)]));
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await ticket('Monsoon Raga')).toBeTruthy();
});

test('shows twelve at a time, with links between the pages', async () => {
  const queries = serveBookings(bookingPage([aBooking(raga, 2)], { total: 13 }));
  renderApp('/bookings');

  await userEvent.click(await screen.findByRole('link', { name: 'Next' }));

  expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
  expect(queries).toEqual(['?limit=12&offset=0', '?limit=12&offset=12']);
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
});

test('a page past the end links back to the first', async () => {
  serveBookings(bookingPage([], { total: 13 }));
  renderApp('/bookings?page=9');

  expect(await screen.findByRole('heading', { name: 'This page is empty' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to the first page' })).toHaveAttribute(
    'href',
    '/bookings',
  );
});

test('having no bookings is said once', async () => {
  serveBookings(bookingPage([]));
  renderApp('/bookings');
  await screen.findByRole('heading', { name: 'No bookings yet' });

  expect(screen.queryByText('0 bookings')).not.toBeInTheDocument();
});

test('free tickets are called free, without a price', async () => {
  const free = anEvent({ name: 'Open Rehearsal', price_paise: 0 });
  serveBookings(bookingPage([aBooking(free, 3)]));
  renderApp('/bookings');

  expect((await ticket('Open Rehearsal')).getByText('3 free tickets')).toBeInTheDocument();
});
