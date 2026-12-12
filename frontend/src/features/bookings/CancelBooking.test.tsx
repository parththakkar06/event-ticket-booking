import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, expect, test, vi } from 'vitest';
import { aBooking, bookingPage, serveBookings } from '../../test/bookings';
import { anEvent } from '../../test/events';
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
