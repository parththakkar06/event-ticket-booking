import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { asha, logInAs } from '../../test/users';

beforeEach(() => logInAs(asha));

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
