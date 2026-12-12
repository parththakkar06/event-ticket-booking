import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, expect, test } from 'vitest';
import type { Event } from '../../api/types';
import { errorResponse } from '../../test/errorResponse';
import { aBooking, bookingPage, serveBookings } from '../../test/bookings';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { asha, logInAs } from '../../test/users';

beforeEach(() => logInAs(asha));

const raga = anEvent({ name: 'Monsoon Raga', price_paise: 120000, seats_available: 3 });

async function openDialog(event: Event = raga) {
  serveEvents(eventPage([event]));
  const app = renderApp('/');
  await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
  return { ...app, dialog: within(screen.getByRole('dialog', { name: `Book ${event.name}` })) };
}

test('opens on one ticket, with the event’s place, time and price', async () => {
  const { dialog } = await openDialog();

  expect(dialog.getByText('Shanmukhananda Hall, Mumbai')).toBeInTheDocument();
  expect(dialog.getByText('Sun, 20 Dec 2099, 7:00 pm IST')).toBeInTheDocument();
  expect(dialog.getByLabelText('Tickets')).toHaveValue('1');
  expect(dialog.getByText('Total: ₹1,200')).toBeInTheDocument();
});

test('the total follows the number of tickets, up to the seats left', async () => {
  const { dialog } = await openDialog();
  const more = dialog.getByRole('button', { name: 'One ticket more' });
  const fewer = dialog.getByRole('button', { name: 'One ticket fewer' });
  expect(fewer).toBeDisabled();

  await userEvent.click(more);
  await userEvent.click(more);

  expect(dialog.getByLabelText('Tickets')).toHaveValue('3');
  expect(dialog.getByText('Total: ₹3,600')).toBeInTheDocument();
  expect(more).toBeDisabled();

  await userEvent.click(fewer);
  expect(dialog.getByText('Total: ₹2,400')).toBeInTheDocument();
});

test.each(['0', '4', '2.5', 'two', ''])('%j tickets can’t be booked', async (typed) => {
  const { dialog } = await openDialog();

  await userEvent.clear(dialog.getByLabelText('Tickets'));
  if (typed) await userEvent.type(dialog.getByLabelText('Tickets'), typed);

  expect(dialog.getByLabelText('Tickets')).toHaveAccessibleDescription(
    'Enter a number from 1 to 3.',
  );
  expect(dialog.getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
  expect(dialog.queryByText(/Total/)).not.toBeInTheDocument();
});

const BOOK = `http://api.test/api/events/${raga.id}/book`;

/** Accepts bookings of `raga` and records each body and idempotency key. */
function acceptBookings() {
  const received: { body: unknown; key: string | null }[] = [];
  server.use(
    http.post(BOOK, async ({ request }) => {
      const body = (await request.json()) as { tickets: number };
      received.push({ body, key: request.headers.get('Idempotency-Key') });
      return HttpResponse.json(aBooking(raga, body.tickets), { status: 201 });
    }),
  );
  return received;
}

test('booking sends the tickets, closes the dialog, says so and refreshes the seats', async () => {
  const { dialog } = await openDialog();
  const received = acceptBookings();
  serveEvents(eventPage([{ ...raga, seats_available: 1 }]));
  await userEvent.click(dialog.getByRole('button', { name: 'One ticket more' }));

  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));

  expect(await screen.findByText('Booked 2 tickets for Monsoon Raga: ₹2,400.')).toBeVisible();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(await screen.findByText('1 seat left')).toBeInTheDocument();
  expect(received.map(({ body }) => body)).toEqual([{ tickets: 2 }]);
  expect(received[0]?.key).toMatch(/^[\w-]{36}$/);
});

function confirmButton() {
  return screen.getByRole('button', { name: 'Confirm booking' });
}

test('can’t be sent twice or closed while the booking is being sent', async () => {
  const { dialog } = await openDialog();
  server.use(http.post(BOOK, () => delay('infinite')));

  await userEvent.click(confirmButton());

  expect(await dialog.findByRole('button', { name: 'Booking…' })).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
});

test('says when someone else took the seats, and shows how many are left', async () => {
  const { dialog } = await openDialog();
  server.use(
    http.post(BOOK, () =>
      errorResponse(409, { code: 'INSUFFICIENT_SEATS', message: 'raw server text' }),
    ),
  );
  serveEvents(eventPage([{ ...raga, seats_available: 1 }]));
  await userEvent.click(dialog.getByRole('button', { name: 'One ticket more' }));

  await userEvent.click(confirmButton());

  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'There aren’t that many seats left. Choose fewer tickets and try again.',
  );
  await waitFor(() =>
    expect(dialog.getByLabelText('Tickets')).toHaveAccessibleDescription('Only 1 seat is left.'),
  );

  // Choosing again takes the old message away.
  await userEvent.click(dialog.getByRole('button', { name: 'One ticket fewer' }));
  expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
  expect(confirmButton()).toBeEnabled();
});

test('says that the event has started, even once it has left the list', async () => {
  const { dialog } = await openDialog();
  server.use(
    http.post(BOOK, () =>
      errorResponse(409, { code: 'EVENT_ALREADY_STARTED', message: 'raw server text' }),
    ),
  );
  serveEvents(eventPage([]));

  await userEvent.click(confirmButton());

  expect(await screen.findByText('No upcoming events')).toBeInTheDocument();
  expect(dialog.getByRole('alert')).toHaveTextContent(
    'This event has already started, so this isn’t possible any more.',
  );
});

test('a second try uses the same key, and a new dialog a new one', async () => {
  const { dialog } = await openDialog();
  const keys: (string | null)[] = [];
  server.use(
    http.post(BOOK, ({ request }) => {
      keys.push(request.headers.get('Idempotency-Key'));
      return HttpResponse.error();
    }),
  );

  await userEvent.click(confirmButton());
  await dialog.findByRole('alert');
  await userEvent.click(confirmButton());
  await waitFor(() => expect(keys).toHaveLength(2));
  await waitFor(() => expect(confirmButton()).toBeEnabled());
  await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(screen.getByRole('button', { name: 'Book tickets' }));
  await userEvent.click(confirmButton());
  await waitFor(() => expect(keys).toHaveLength(3));

  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[0]);
});

test('the number of tickets can’t change while the booking is being sent', async () => {
  const { dialog } = await openDialog();
  server.use(http.post(BOOK, () => delay('infinite')));

  await userEvent.click(confirmButton());
  await dialog.findByRole('button', { name: 'Booking…' });

  expect(dialog.getByLabelText('Tickets')).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'One ticket more' })).toBeDisabled();
});

test('Escape doesn’t close the dialog while the booking is being sent', async () => {
  const { dialog } = await openDialog();
  server.use(http.post(BOOK, () => delay('infinite')));
  // What the browser sends on Escape; it closes the dialog unless someone prevents it.
  const pressEscape = () => {
    const cancel = new Event('cancel', { cancelable: true });
    fireEvent(screen.getByRole('dialog'), cancel);
    return cancel;
  };
  expect(pressEscape().defaultPrevented).toBe(false);

  await userEvent.click(confirmButton());
  await dialog.findByRole('button', { name: 'Booking…' });

  expect(pressEscape().defaultPrevented).toBe(true);
});

test('a refused booking moves the focus to the message', async () => {
  const { dialog } = await openDialog();
  server.use(http.post(BOOK, () => HttpResponse.error()));

  await userEvent.click(confirmButton());

  expect(await dialog.findByRole('alert')).toHaveFocus();
});

test('a new booking is already in My Bookings, even if that page was open before', async () => {
  serveBookings(bookingPage([]));
  serveEvents(eventPage([raga]));
  renderApp('/bookings');
  await screen.findByRole('heading', { name: 'No bookings yet' });
  await userEvent.click(screen.getByRole('link', { name: 'Events' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));

  acceptBookings();
  const refreshes = serveBookings(bookingPage([aBooking(raga, 1)]));
  await userEvent.click(confirmButton());
  await screen.findByText('Booked 1 ticket for Monsoon Raga: ₹1,200.');
  await waitFor(() => expect(refreshes).toHaveLength(1));

  await userEvent.click(screen.getByRole('link', { name: 'My bookings' }));
  expect(screen.queryByText('No bookings yet')).not.toBeInTheDocument();
  expect(await screen.findByText('1 ticket, ₹1,200')).toBeInTheDocument();
});

test('says that free tickets were free', async () => {
  const rehearsal = { ...raga, name: 'Open Rehearsal', price_paise: 0 };
  await openDialog(rehearsal);
  server.use(http.post(BOOK, () => HttpResponse.json(aBooking(rehearsal, 1), { status: 201 })));

  await userEvent.click(confirmButton());

  expect(await screen.findByText('Booked 1 free ticket for Open Rehearsal.')).toBeInTheDocument();
});
