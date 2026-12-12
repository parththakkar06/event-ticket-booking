import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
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
