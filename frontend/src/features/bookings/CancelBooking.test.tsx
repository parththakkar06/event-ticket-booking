import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { aBooking, bookingPage, serveBookings } from '../../test/bookings';
import { anEvent } from '../../test/events';
import { renderApp } from '../../test/renderApp';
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
