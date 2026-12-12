import { screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { asha, logInAs } from '../../test/users';

const SEARCH = '/api/events/search';

beforeEach(() => logInAs(asha));

test('filters in the URL search the events', async () => {
  const requests = serveEvents(eventPage([anEvent()]));
  renderApp('/?name=raga&category=concert&max=1500');

  await screen.findByRole('heading', { name: 'Monsoon Raga' });

  expect(requests).toEqual([`${SEARCH}?name=raga&category=concert&max_price_paise=150000`]);
});
