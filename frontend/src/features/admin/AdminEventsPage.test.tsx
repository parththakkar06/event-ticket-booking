import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { errorResponse } from '../../test/errorResponse';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { admin, logInAs } from '../../test/users';

beforeEach(() => logInAs(admin));

const raga = anEvent({ code: 'RAGA-26', name: 'Monsoon Raga', price_paise: 49950 });

test('lists the upcoming events in a table, with their codes', async () => {
  serveEvents(eventPage([raga]));
  renderApp('/admin/events');

  const row = within(await screen.findByRole('row', { name: /Monsoon Raga/ }));

  expect(row.getByText('RAGA-26')).toBeInTheDocument();
  expect(row.getByText('Shanmukhananda Hall, Mumbai')).toBeInTheDocument();
  expect(row.getByRole('cell', { name: 'Sun, 20 Dec 2099, 7:00 pm IST' })).toBeInTheDocument();
  expect(row.getByRole('cell', { name: '₹499.50' })).toBeInTheDocument();
  expect(row.getByRole('cell', { name: /34/ })).toBeInTheDocument();
  expect(row.getByRole('link', { name: 'Edit Monsoon Raga' })).toHaveAttribute(
    'href',
    `/admin/events/${raga.id}/edit`,
  );
  expect(screen.getByText('1 event')).toBeInTheDocument();
});

test('without events, offers to add the first', async () => {
  serveEvents(eventPage([]));
  renderApp('/admin/events');

  expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
  const links = screen.getAllByRole('link', { name: 'Add an event' });
  expect(links[0]).toHaveAttribute('href', '/admin/events/new');
});

const EVENT = `http://api.test/api/events/${raga.id}`;

async function openDialog(action: string, title: string) {
  serveEvents(eventPage([raga]));
  renderApp('/admin/events');
  await userEvent.click(await screen.findByRole('button', { name: `${action} Monsoon Raga` }));
  return within(screen.getByRole('dialog', { name: title }));
}

describe('deleting', () => {
  const openDelete = () => openDialog('Delete', 'Delete this event?');

  test('asks first, naming the event; keeping it sends nothing', async () => {
    const sent = vi.fn();
    server.use(http.delete(EVENT, sent));
    const dialog = await openDelete();

    expect(
      dialog.getByText('This deletes Monsoon Raga (RAGA-26). It can’t be undone.'),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Keep event' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent).not.toHaveBeenCalled();
  });

  test('confirming deletes it, refreshes the list and moves the focus to its heading', async () => {
    const dialog = await openDelete();
    server.use(http.delete(EVENT, () => new HttpResponse(null, { status: 204 })));
    serveEvents(eventPage([]));

    await userEvent.click(dialog.getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByText('Deleted Monsoon Raga.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  test('an event with bookings stays, and the dialog says why', async () => {
    const dialog = await openDelete();
    server.use(
      http.delete(EVENT, () => errorResponse(409, { code: 'EVENT_HAS_BOOKINGS', message: 'raw' })),
    );

    await userEvent.click(dialog.getByRole('button', { name: 'Delete event' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'This event has confirmed bookings, so it can’t be deleted.',
    );
    expect(dialog.queryByRole('button', { name: 'Delete event' })).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Close' })).toBeEnabled();
  });
});

describe('adding seats', () => {
  const ADD = `${EVENT}/add-seats`;
  const openAdd = () => openDialog('Add seats to', 'Add seats to Monsoon Raga');

  test('adds them and says how many there are now', async () => {
    let sent: unknown;
    const dialog = await openAdd();
    expect(dialog.getByText('34 seats are left now.')).toBeInTheDocument();
    server.use(
      http.post(ADD, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...raga, seats_available: 84 });
      }),
    );
    serveEvents(eventPage([{ ...raga, seats_available: 84 }]));

    await userEvent.type(dialog.getByLabelText('Seats to add'), '50');
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByText('Monsoon Raga now has 84 seats left.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('cell', { name: /84/ })).toBeInTheDocument();
    expect(sent).toEqual({ seats: 50 });
  });

  test.each(['', '0', '1.5', '100001'])('%j seats can’t be added', async (typed) => {
    const sent = vi.fn();
    server.use(http.post(ADD, sent));
    const dialog = await openAdd();

    const seats = dialog.getByLabelText('Seats to add');
    if (typed) await userEvent.type(seats, typed);
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    await waitFor(() =>
      expect(seats).toHaveAccessibleDescription('Enter a whole number from 1 to 1,00,000.'),
    );
    expect(sent).not.toHaveBeenCalled();
  });

  test('a lost answer shows the seats there are, so they aren’t added twice', async () => {
    const dialog = await openAdd();
    server.use(http.post(ADD, () => HttpResponse.error()));
    serveEvents(eventPage([{ ...raga, seats_available: 84 }]));

    await userEvent.type(dialog.getByLabelText('Seats to add'), '50');
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(/couldn’t reach the server/);
    expect(await dialog.findByText('84 seats are left now.')).toBeInTheDocument();
  });

  test('once the event has started, it can only be closed', async () => {
    const dialog = await openAdd();
    server.use(
      http.post(ADD, () => errorResponse(409, { code: 'EVENT_ALREADY_STARTED', message: 'raw' })),
    );

    await userEvent.type(dialog.getByLabelText('Seats to add'), '50');
    await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'This event has already started, so this isn’t possible any more.',
    );
    expect(dialog.queryByRole('button', { name: 'Add seats' })).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Close' })).toBeEnabled();
  });
});

test.each([
  [
    'adding an event',
    async () => {
      server.use(http.post('http://api.test/api/events', () => HttpResponse.json(raga)));
      await userEvent.click(screen.getByRole('link', { name: 'Add an event' }));
      await userEvent.type(await screen.findByLabelText('Event code'), 'NEW-1');
      await userEvent.type(screen.getByLabelText('Name'), 'New');
      await userEvent.type(screen.getByLabelText('Venue'), 'Hall');
      await userEvent.selectOptions(screen.getByLabelText('Category'), 'Sports');
      await userEvent.type(screen.getByLabelText(/^Starts/), '2099-01-01T10:00');
      await userEvent.type(screen.getByLabelText(/^Price/), '0');
      await userEvent.type(screen.getByLabelText('Seats'), '5');
      await userEvent.click(screen.getByRole('button', { name: 'Add event' }));
    },
  ],
  [
    'editing an event',
    async () => {
      server.use(
        http.get(EVENT, () => HttpResponse.json(raga)),
        http.put(EVENT, () => HttpResponse.json(raga)),
      );
      await userEvent.click(screen.getByRole('link', { name: 'Edit Monsoon Raga' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    },
  ],
  [
    'deleting an event',
    async () => {
      server.use(http.delete(EVENT, () => new HttpResponse(null, { status: 204 })));
      await userEvent.click(screen.getByRole('button', { name: 'Delete Monsoon Raga' }));
      await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    },
  ],
  [
    'adding seats',
    async () => {
      server.use(http.post(`${EVENT}/add-seats`, () => HttpResponse.json(raga)));
      await userEvent.click(screen.getByRole('button', { name: 'Add seats to Monsoon Raga' }));
      await userEvent.type(screen.getByLabelText('Seats to add'), '5');
      await userEvent.click(screen.getByRole('button', { name: 'Add seats' }));
    },
  ],
])('%s reloads the public events list while it is off the screen', async (_, change) => {
  // Filtered, so it's a different list from the one the admin page shows.
  const requests = serveEvents(eventPage([raga]));
  renderApp('/?name=raga');
  await userEvent.click(await screen.findByRole('link', { name: 'Manage events' }));
  await screen.findByRole('row', { name: /Monsoon Raga/ });
  const searches = () => requests.filter((path) => path.startsWith('/api/events/search'));
  expect(searches()).toHaveLength(1);

  await change();

  await waitFor(() => expect(searches()).toHaveLength(2));
});
