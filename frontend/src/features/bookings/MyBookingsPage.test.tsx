import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { aBooking, bookingPage, serveBookings } from '../../test/bookings';
import { anEvent } from '../../test/events';
import { renderApp } from '../../test/renderApp';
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
