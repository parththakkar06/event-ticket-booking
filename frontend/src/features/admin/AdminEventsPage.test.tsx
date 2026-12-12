import { screen, within } from '@testing-library/react';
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
