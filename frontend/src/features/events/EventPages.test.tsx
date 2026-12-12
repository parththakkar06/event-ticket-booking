import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

test('moves between pages and keeps the filters', async () => {
  serveEvents(eventPage([anEvent()], { total: 30 }));
  const { location } = renderApp('/?category=concert');
  const pages = within(await screen.findByRole('navigation', { name: 'Pages' }));
  expect(pages.getByText('Page 1 of 3')).toBeInTheDocument();
  expect(pages.queryByRole('link', { name: 'Previous' })).not.toBeInTheDocument();

  await userEvent.click(pages.getByRole('link', { name: 'Next' }));
  expect(location()).toBe('/?category=concert&page=2');

  await userEvent.click(await screen.findByRole('link', { name: 'Next' }));
  expect(await screen.findByText('Page 3 of 3')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Next' })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('link', { name: 'Previous' }));
  expect(location()).toBe('/?category=concert&page=2');
});

test('a single page needs no page links', async () => {
  serveEvents(eventPage([anEvent()]));
  renderApp('/');

  await screen.findByRole('heading', { name: 'Monsoon Raga' });

  expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
});

test('a page past the end leads back to the first one', async () => {
  serveEvents(eventPage([], { total: 30 }));
  const { location } = renderApp('/?category=concert&page=9');

  expect(await screen.findByRole('heading', { name: 'This page is empty' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Go to the first page' }));

  expect(location()).toBe('/?category=concert');
});

test('changing the page moves focus to the top of the list', async () => {
  serveEvents(eventPage([anEvent()], { total: 30 }));
  renderApp('/');
  expect(document.body).toHaveFocus(); // opening the app doesn't move it

  await userEvent.click(await screen.findByRole('link', { name: 'Next' }));

  expect(screen.getByRole('heading', { name: 'Upcoming events' })).toHaveFocus();
});
