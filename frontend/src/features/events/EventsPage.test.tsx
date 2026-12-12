import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { errorResponse } from '../../test/errorResponse';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { asha, logInAs } from '../../test/users';

const EVENTS = 'http://api.test/api/events';

beforeEach(() => logInAs(asha));

afterEach(() => vi.useRealTimers());

async function card(name: string) {
  const title = await screen.findByRole('heading', { name });
  return title.closest('li')!;
}

test('lists events with price, local start, venue, category and seats left', async () => {
  serveEvents(
    eventPage([
      anEvent({ name: 'Monsoon Raga' }),
      anEvent({ id: '2', name: 'Open Rehearsal', category: 'theatre', price_paise: 0 }),
    ]),
  );
  renderApp('/');

  const raga = within(await card('Monsoon Raga'));
  expect(raga.getByText('₹1,200')).toBeInTheDocument();
  expect(raga.getByText('Shanmukhananda Hall, Mumbai')).toBeInTheDocument();
  expect(raga.getByText('concert')).toBeInTheDocument();
  expect(raga.getByText('20')).toBeInTheDocument();
  expect(raga.getByText('Dec 2099')).toBeInTheDocument();
  expect(raga.getByText('7:00 pm IST')).toBeInTheDocument();
  expect(raga.getByText('34 seats left')).toBeInTheDocument();
  // The code is an admin detail.
  expect(raga.queryByText('MONSOON-RAGA')).not.toBeInTheDocument();

  expect(within(await card('Open Rehearsal')).getByText('Free')).toBeInTheDocument();
});

test('says that events are loading', async () => {
  server.use(http.get(EVENTS, () => delay('infinite')));
  renderApp('/');

  expect(await screen.findByText('Loading events…')).toBeInTheDocument();
});

test('explains a failure and loads the events on a second try', async () => {
  server.use(
    http.get(EVENTS, () => errorResponse(500, { code: 'INTERNAL_ERROR', message: 'raw text' })),
  );
  renderApp('/');

  expect(
    await screen.findByRole('heading', { name: 'We couldn’t load the events' }),
  ).toBeInTheDocument();
  expect(screen.queryByText('raw text')).not.toBeInTheDocument();

  serveEvents(eventPage([anEvent({ name: 'Monsoon Raga' })]));
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await card('Monsoon Raga')).toBeInTheDocument();
});

test('explains an empty list', async () => {
  serveEvents(eventPage([]));
  renderApp('/');

  expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check again' })).toBeInTheDocument();
});

test('an open event can be booked', async () => {
  serveEvents(eventPage([anEvent({ name: 'Monsoon Raga' })]));
  renderApp('/');

  const raga = within(await card('Monsoon Raga'));

  expect(raga.getByRole('button', { name: 'Book tickets' })).toBeEnabled();
});

test('a sold-out event can’t be booked, and says why', async () => {
  serveEvents(eventPage([anEvent({ name: 'Tughlaq', seats_available: 0 })]));
  renderApp('/');

  const tughlaq = within(await card('Tughlaq'));

  const button = tughlaq.getByRole('button', { name: 'Sold out' });
  expect(button).toBeDisabled();
  expect(button).toHaveAccessibleDescription(
    'Every seat is booked. Seats reappear here if someone cancels.',
  );
});

test('booking closes by itself when the event starts', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-20T13:29:50Z'), toFake: ['Date', 'setInterval'] });
  serveEvents(eventPage([anEvent({ name: 'Monsoon Raga', starts_at: '2026-12-20T13:30:00Z' })]));
  renderApp('/');
  const raga = within(await card('Monsoon Raga'));
  expect(raga.getByRole('button', { name: 'Book tickets' })).toBeEnabled();

  act(() => {
    vi.advanceTimersByTime(30_000);
  });

  const button = raga.getByRole('button', { name: 'Started' });
  expect(button).toBeDisabled();
  expect(button).toHaveAccessibleDescription('Booking closed when the event started.');
});

test('a failed refresh keeps the events on the screen', async () => {
  serveEvents(eventPage([anEvent({ name: 'Monsoon Raga' })]));
  const { queryClient } = renderApp('/');
  await card('Monsoon Raga');

  server.use(
    http.get(EVENTS, () => errorResponse(500, { code: 'INTERNAL_ERROR', message: 'raw text' })),
  );
  await act(async () => {
    await queryClient.invalidateQueries();
    // The query library tells components about the failure one tick later.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(screen.getByRole('heading', { name: 'Monsoon Raga' })).toBeInTheDocument();
});
