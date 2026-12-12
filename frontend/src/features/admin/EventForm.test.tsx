import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, expect, test } from 'vitest';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { admin, logInAs } from '../../test/users';

const EVENTS = 'http://api.test/api/events';

beforeEach(() => {
  logInAs(admin);
  serveEvents(eventPage([]));
});

async function fill(label: RegExp, value: string) {
  const field = await screen.findByLabelText(label);
  await userEvent.clear(field);
  if (value) await userEvent.type(field, value);
}

async function fillEverything() {
  await fill(/^Event code/, ' raga-26 ');
  await fill(/^Name/, 'Monsoon Raga');
  await fill(/^Venue/, 'Shanmukhananda Hall, Mumbai');
  await userEvent.selectOptions(screen.getByLabelText(/^Category/), 'Concert');
  await fill(/^Starts/, '2099-12-20T19:00');
  await fill(/^Price/, '499.50');
  await fill(/^Seats/, '120');
}

test('adds an event, with the time in UTC and the price in paise', async () => {
  let sent: unknown;
  server.use(
    http.post(EVENTS, async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(anEvent({ name: 'Monsoon Raga' }), { status: 201 });
    }),
  );
  const { location } = renderApp('/admin/events/new');

  await fillEverything();
  await userEvent.click(screen.getByRole('button', { name: 'Add event' }));

  expect(await screen.findByText('Added Monsoon Raga.')).toBeInTheDocument();
  await waitFor(() => expect(location()).toBe('/admin/events'));
  expect(sent).toEqual({
    code: 'RAGA-26',
    name: 'Monsoon Raga',
    venue: 'Shanmukhananda Hall, Mumbai',
    category: 'concert',
    starts_at: '2099-12-20T13:30:00.000Z',
    price_paise: 49950,
    seats_available: 120,
  });
});
