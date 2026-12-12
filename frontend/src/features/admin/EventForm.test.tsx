import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { errorResponse } from '../../test/errorResponse';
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

describe('refuses what the API would refuse', () => {
  test.each([
    ['code', /^Event code/, 'A!', 'Use 3 to 20 letters, digits or hyphens.'],
    ['name', /^Name/, '', 'Enter 1 to 120 characters.'],
    ['venue', /^Venue/, 'v'.repeat(121), 'Enter 1 to 120 characters.'],
    ['missing start', /^Starts/, '', 'Enter a date and time.'],
    ['past start', /^Starts/, '2020-01-01T10:00', 'Choose a time in the future, before 2100.'],
    ['negative price', /^Price/, '-1', 'Enter an amount in rupees, like 499, or 0 for free.'],
    ['missing price', /^Price/, '', 'Enter an amount in rupees, like 499, or 0 for free.'],
    ['high price', /^Price/, '100000.01', 'Enter at most 1,00,000.'],
    ['no seats', /^Seats/, '0', 'Enter a whole number from 1 to 1,00,000.'],
    ['many seats', /^Seats/, '100001', 'Enter a whole number from 1 to 1,00,000.'],
    ['part of a seat', /^Seats/, '2.5', 'Enter a whole number from 1 to 1,00,000.'],
  ])('%s', async (_, label, value, message) => {
    const sent = vi.fn();
    server.use(http.post(EVENTS, sent));
    renderApp('/admin/events/new');
    await fillEverything();

    await fill(label, value);
    await userEvent.click(screen.getByRole('button', { name: 'Add event' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message);
    expect(sent).not.toHaveBeenCalled();
  });

  test('no category', async () => {
    renderApp('/admin/events/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Add event' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Category')).toHaveAccessibleDescription('Choose a category.'),
    );
  });
});

describe('when the API refuses', () => {
  const taken = { code: 'EVENT_CODE_TAKEN', message: 'raw server text' } as const;

  test('a code in use is explained on the code field, which gets the focus', async () => {
    server.use(http.post(EVENTS, () => errorResponse(409, taken)));
    renderApp('/admin/events/new');
    await fillEverything();

    await userEvent.click(screen.getByRole('button', { name: 'Add event' }));

    const code = screen.getByLabelText('Event code');
    await waitFor(() =>
      expect(code).toHaveAccessibleDescription(
        'Another event already uses this code. Choose a different one.',
      ),
    );
    expect(code).toHaveFocus();
  });

  test('any other error is explained above the buttons, and nothing typed is lost', async () => {
    server.use(http.post(EVENTS, () => HttpResponse.error()));
    renderApp('/admin/events/new');
    await fillEverything();

    await userEvent.click(screen.getByRole('button', { name: 'Add event' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'We couldn’t reach the server. Check your connection and try again.',
    );
    expect(alert).toHaveFocus();
    expect(screen.getByLabelText('Name')).toHaveValue('Monsoon Raga');
  });

  test('it can’t be sent twice', async () => {
    server.use(http.post(EVENTS, () => delay('infinite')));
    renderApp('/admin/events/new');
    await fillEverything();

    await userEvent.click(screen.getByRole('button', { name: 'Add event' }));

    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
  });
});

describe('editing', () => {
  const raga = anEvent({
    code: 'RAGA-26',
    name: 'Monsoon Raga',
    starts_at: '2099-12-20T13:30:45Z',
    price_paise: 49950,
    seats_available: 0,
  });
  const EVENT = `${EVENTS}/${raga.id}`;
  const EDIT = `/admin/events/${raga.id}/edit`;

  test('starts from the event as it is now, without its seats', async () => {
    server.use(http.get(EVENT, () => HttpResponse.json(raga)));
    renderApp(EDIT);

    expect(await screen.findByLabelText('Event code')).toHaveValue('RAGA-26');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Edit Monsoon Raga');
    expect(screen.getByLabelText('Name')).toHaveValue('Monsoon Raga');
    expect(screen.getByLabelText('Venue')).toHaveValue('Shanmukhananda Hall, Mumbai');
    expect(screen.getByLabelText('Category')).toHaveValue('concert');
    expect(screen.getByLabelText(/^Starts/)).toHaveValue('2099-12-20T19:00');
    expect(screen.getByLabelText(/^Price/)).toHaveValue('499.5');
    expect(screen.queryByLabelText(/^Seats/)).not.toBeInTheDocument();
  });

  test('saves the changes, and keeps a start that wasn’t touched exactly', async () => {
    let sent: unknown;
    server.use(
      http.get(EVENT, () => HttpResponse.json(raga)),
      http.put(EVENT, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...raga, name: 'Winter Raga' });
      }),
    );
    const { location } = renderApp(EDIT);

    await fill(/^Name/, 'Winter Raga');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Saved Winter Raga.')).toBeInTheDocument();
    await waitFor(() => expect(location()).toBe('/admin/events'));
    expect(sent).toEqual({
      code: 'RAGA-26',
      name: 'Winter Raga',
      venue: raga.venue,
      category: 'concert',
      starts_at: '2099-12-20T13:30:45Z',
      price_paise: 49950,
    });
  });

  test('an event that no longer exists leads back to the list', async () => {
    server.use(
      http.get(EVENT, () => errorResponse(404, { code: 'EVENT_NOT_FOUND', message: 'raw' })),
    );
    renderApp(EDIT);
    expect(await screen.findByText('Loading the event…')).toBeInTheDocument();

    expect(await screen.findByText('This event no longer exists.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to all events' })).toHaveAttribute(
      'href',
      '/admin/events',
    );
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  test('an event that failed to load can be tried again', async () => {
    server.use(
      http.get(EVENT, () => errorResponse(503, { code: 'SERVICE_UNAVAILABLE', message: 'raw' })),
    );
    renderApp(EDIT);
    const again = await screen.findByRole('button', { name: 'Try again' });

    server.use(http.get(EVENT, () => HttpResponse.json(raga)));
    await userEvent.click(again);

    expect(await screen.findByLabelText('Event code')).toHaveValue('RAGA-26');
  });

  test('an event that has started can’t be edited', async () => {
    const started = { ...raga, starts_at: '2020-01-01T10:00:00Z' };
    server.use(http.get(EVENT, () => HttpResponse.json(started)));
    renderApp(EDIT);

    expect(
      await screen.findByRole('heading', { name: 'This event has started' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Event code')).not.toBeInTheDocument();
  });
});
