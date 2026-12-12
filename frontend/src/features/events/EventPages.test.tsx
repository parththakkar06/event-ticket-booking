import { screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { anEvent, eventPage, serveEvents } from '../../test/events';
import { renderApp } from '../../test/renderApp';
import { asha, logInAs } from '../../test/users';

beforeEach(() => logInAs(asha));

test('the page in the URL decides which events are fetched', async () => {
  const requests = serveEvents(eventPage([anEvent()], { total: 30, offset: 12 }));
  renderApp('/?category=concert&page=2');

  await screen.findByRole('heading', { name: 'Monsoon Raga' });

  expect(requests).toEqual(['/api/events/search?category=concert&limit=12&offset=12']);
});
