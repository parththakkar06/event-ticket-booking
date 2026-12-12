import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, expect, test, vi } from 'vitest';
import { aBooking, bookingPage, serveBookings } from '../../test/bookings';
import { errorResponse } from '../../test/errorResponse';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { asha, logInAs } from '../../test/users';

beforeEach(() => logInAs(asha));

const ragaBooking = aBooking(anEvent({ name: 'Monsoon Raga' }), 2);

/** The list item for the booking of the event called `name`. */
async function ticket(name: string) {
  const heading = await screen.findByRole('heading', { name });
  return within(heading.closest('li')!);
}

test('only a booking that can still be cancelled offers it', async () => {
  const started = aBooking(anEvent({ name: 'Old Play' }), 1, { id: 'b', can_cancel: false });
  const cancelled = aBooking(anEvent({ name: 'Tughlaq' }), 1, {
    id: 'c',
    status: 'cancelled',
    can_cancel: false,
  });
  serveBookings(bookingPage([ragaBooking, started, cancelled]));
  renderApp('/bookings');

  const button = { name: 'Cancel booking' };
  expect((await ticket('Monsoon Raga')).getByRole('button', button)).toBeEnabled();

  const reason = 'Cancelling closed when the event started.';
  const oldPlay = await ticket('Old Play');
  expect(oldPlay.queryByRole('button', button)).not.toBeInTheDocument();
  expect(oldPlay.getByText(reason)).toBeInTheDocument();

  const tughlaq = await ticket('Tughlaq');
  expect(tughlaq.queryByRole('button', button)).not.toBeInTheDocument();
  expect(tughlaq.queryByText(reason)).not.toBeInTheDocument();
});

const CANCEL = `http://api.test/api/bookings/${ragaBooking.id}/cancel`;

async function openDialog() {
  serveBookings(bookingPage([ragaBooking]));
  renderApp('/bookings');
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
  return within(screen.getByRole('dialog', { name: 'Cancel this booking?' }));
}

test('asks first, naming the event and the tickets; keeping the booking sends nothing', async () => {
  const sent = vi.fn();
  server.use(http.post(CANCEL, sent));
  const dialog = await openDialog();

  expect(
    dialog.getByText('This gives up your 2 tickets for Monsoon Raga. It can’t be undone.'),
  ).toBeInTheDocument();
  await userEvent.click(dialog.getByRole('button', { name: 'Keep booking' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect((await ticket('Monsoon Raga')).getByText('Confirmed')).toBeInTheDocument();
  expect(sent).not.toHaveBeenCalled();
});

const cancelledBooking = { ...ragaBooking, status: 'cancelled', can_cancel: false } as const;

function confirm(dialog: Awaited<ReturnType<typeof openDialog>>) {
  return userEvent.click(dialog.getByRole('button', { name: 'Cancel booking' }));
}

test('confirming cancels the booking and updates it at once', async () => {
  const dialog = await openDialog();
  server.use(
    http.post(CANCEL, () => HttpResponse.json(cancelledBooking)),
    // The refresh takes its time, and meanwhile the old status would be wrong.
    http.get('http://api.test/api/bookings/me', () => delay('infinite')),
  );

  await confirm(dialog);

  expect(await screen.findByText('Cancelled your 2 tickets for Monsoon Raga.')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const raga = await ticket('Monsoon Raga');
  expect(raga.getByText('Cancelled')).toBeInTheDocument();
  expect(raga.queryByRole('button')).not.toBeInTheDocument();
});

test('can’t be sent twice or closed while the cancellation is being sent', async () => {
  const dialog = await openDialog();
  server.use(http.post(CANCEL, () => delay('infinite')));

  await confirm(dialog);

  expect(await dialog.findByRole('button', { name: 'Cancelling…' })).toBeDisabled();
  expect(dialog.getByRole('button', { name: 'Keep booking' })).toBeDisabled();
  const escape = new Event('cancel', { cancelable: true });
  fireEvent(screen.getByRole('dialog'), escape);
  expect(escape.defaultPrevented).toBe(true);
});

test('a failure that may pass is explained and can be tried again', async () => {
  const dialog = await openDialog();
  server.use(http.post(CANCEL, () => HttpResponse.error()));

  await confirm(dialog);

  const message = await dialog.findByRole('alert');
  expect(message).toHaveTextContent(
    'We couldn’t reach the server. Check your connection and try again.',
  );
  expect(message).toHaveFocus();
  expect(dialog.getByRole('button', { name: 'Cancel booking' })).toBeEnabled();
});

test.each([
  ['BOOKING_ALREADY_CANCELLED', cancelledBooking, 'This booking is already cancelled.'],
  [
    'EVENT_ALREADY_STARTED',
    { ...ragaBooking, can_cancel: false },
    'This event has already started, so this isn’t possible any more.',
  ],
] as const)('after %s it can only be closed', async (code, refreshed, reason) => {
  const dialog = await openDialog();
  server.use(http.post(CANCEL, () => errorResponse(409, { code, message: 'raw server text' })));
  serveBookings(bookingPage([refreshed]));

  await confirm(dialog);

  expect(await dialog.findByRole('alert')).toHaveTextContent(reason);
  expect(await dialog.findByRole('button', { name: 'Close' })).toBeEnabled();
  expect(dialog.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
});

test('the focus goes to the cancelled booking, whose button is gone', async () => {
  const dialog = await openDialog();
  server.use(http.post(CANCEL, () => HttpResponse.json(cancelledBooking)));
  serveBookings(bookingPage([cancelledBooking]));

  await confirm(dialog);

  await waitFor(() => expect(screen.getByRole('heading', { name: 'Monsoon Raga' })).toHaveFocus());
});

test('closing after a refusal moves the focus to the booking too', async () => {
  const dialog = await openDialog();
  server.use(
    http.post(CANCEL, () =>
      errorResponse(409, { code: 'BOOKING_ALREADY_CANCELLED', message: 'raw server text' }),
    ),
  );
  serveBookings(bookingPage([cancelledBooking]));
  await confirm(dialog);

  await userEvent.click(await dialog.findByRole('button', { name: 'Close' }));

  expect(screen.getByRole('heading', { name: 'Monsoon Raga' })).toHaveFocus();
});

test('the returned seats are already on the events page when it opens', async () => {
  const raga = anEvent({ name: 'Monsoon Raga', seats_available: 0 });
  serveEvents(eventPage([raga]));
  serveBookings(bookingPage([ragaBooking]));
  renderApp('/');
  await screen.findByText('0 seats left');
  await userEvent.click(screen.getByRole('link', { name: 'My bookings' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));

  server.use(http.post(CANCEL, () => HttpResponse.json(cancelledBooking)));
  const refreshes = serveEvents(eventPage([{ ...raga, seats_available: 2 }]));
  await confirm(within(screen.getByRole('dialog')));
  await waitFor(() => expect(refreshes).toHaveLength(1));
  await screen.findByText('Cancelled your 2 tickets for Monsoon Raga.');

  await userEvent.click(screen.getByRole('link', { name: 'Events' }));
  expect(screen.queryByText('0 seats left')).not.toBeInTheDocument();
  expect(await screen.findByText('2 seats left')).toBeInTheDocument();
});
