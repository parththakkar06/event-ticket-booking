import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import type { Event } from '../../api/types';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { asha, logInAs } from '../../test/users';

beforeEach(() => logInAs(asha));

const raga = anEvent({ name: 'Monsoon Raga', price_paise: 120000, seats_available: 3 });

async function openDialog(event: Event = raga) {
  serveEvents(eventPage([event]));
  const app = renderApp('/');
  await userEvent.click(await screen.findByRole('button', { name: 'Book tickets' }));
  return { ...app, dialog: within(screen.getByRole('dialog', { name: `Book ${event.name}` })) };
}

test('opens on one ticket, with the event’s place, time and price', async () => {
  const { dialog } = await openDialog();

  expect(dialog.getByText('Shanmukhananda Hall, Mumbai')).toBeInTheDocument();
  expect(dialog.getByText('Sun, 20 Dec 2099, 7:00 pm IST')).toBeInTheDocument();
  expect(dialog.getByLabelText('Tickets')).toHaveValue('1');
  expect(dialog.getByText('Total: ₹1,200')).toBeInTheDocument();
});
