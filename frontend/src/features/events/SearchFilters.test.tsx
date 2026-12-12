import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

  expect(requests).toEqual([
    `${SEARCH}?name=raga&category=concert&max_price_paise=150000&limit=12&offset=0`,
  ]);
});

test('submitting the form puts the filters in the URL and searches', async () => {
  const requests = serveEvents(eventPage([anEvent()]));
  const { location } = renderApp('/');

  await userEvent.type(screen.getByLabelText('Event name'), 'raga');
  await userEvent.type(screen.getByLabelText('Venue'), 'Mumbai');
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Concert');
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-19' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-20' } });
  await userEvent.type(screen.getByLabelText('Lowest price (₹)'), '100');
  await userEvent.type(screen.getByLabelText('Highest price (₹)'), '1500');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));

  await waitFor(() =>
    expect(location()).toBe(
      '/?name=raga&venue=Mumbai&category=concert&from=2026-12-19&to=2026-12-20&min=100&max=1500',
    ),
  );
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[1]).toContain(`${SEARCH}?name=raga&venue=Mumbai&category=concert&date_from=`);
});

test('clearing the filters empties the form and lists every event again', async () => {
  const requests = serveEvents(eventPage([anEvent()]));
  const { location } = renderApp('/?name=raga&category=concert');
  expect(screen.getByLabelText('Event name')).toHaveValue('raga');
  expect(screen.getByLabelText('Category')).toHaveValue('concert');

  await userEvent.click(screen.getByRole('link', { name: 'Clear filters' }));

  expect(location()).toBe('/');
  expect(screen.getByLabelText('Event name')).toHaveValue('');
  expect(screen.getByLabelText('Category')).toHaveValue('');
  await waitFor(() => expect(requests.at(-1)).toBe('/api/events?limit=12&offset=0'));
  expect(screen.queryByRole('link', { name: 'Clear filters' })).not.toBeInTheDocument();
});

test('a search without matches says so and offers to clear the filters', async () => {
  serveEvents(eventPage([]));
  renderApp('/?name=opera');

  const message = await screen.findByRole('heading', { name: 'No events match these filters' });

  expect(within(message.parentElement!).getByRole('link', { name: 'Clear filters' })).toBeVisible();
});

test('ranges that end before they start are explained, and nothing is searched', async () => {
  serveEvents(eventPage([anEvent()]));
  const { location } = renderApp('/');

  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-20' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-19' } });
  await userEvent.type(screen.getByLabelText('Lowest price (₹)'), '1000');
  await userEvent.type(screen.getByLabelText('Highest price (₹)'), '500');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));

  await waitFor(() =>
    expect(screen.getByLabelText('To')).toHaveAccessibleDescription(
      'Choose the same day as From, or a later one.',
    ),
  );
  expect(screen.getByLabelText('Highest price (₹)')).toHaveAccessibleDescription(
    'Enter at least the lowest price.',
  );
  expect(location()).toBe('/');
});

test('says how many events were found', async () => {
  serveEvents(eventPage([anEvent()], { total: 30 }));
  renderApp('/?name=raga');
  expect(await screen.findByText('30 events')).toHaveRole('status');

  serveEvents(eventPage([anEvent()]));
  await userEvent.click(screen.getByRole('link', { name: 'Clear filters' }));

  expect(await screen.findByText('1 event')).toHaveRole('status');
});

test('a new search starts at its first page', async () => {
  serveEvents(eventPage([anEvent()], { total: 30 }));
  const { location } = renderApp('/?page=3');

  await userEvent.type(screen.getByLabelText('Event name'), 'raga');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));

  await waitFor(() => expect(location()).toBe('/?name=raga'));
});

test('on phones the other filters fold away behind a button', async () => {
  serveEvents(eventPage([anEvent()]));
  renderApp('/');

  const toggle = screen.getByRole('button', { name: 'More filters' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await userEvent.click(toggle);

  expect(screen.getByRole('button', { name: 'Fewer filters' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('the other filters start open when one of them is in use', () => {
  serveEvents(eventPage([anEvent()]));
  renderApp('/?venue=Mumbai');

  expect(screen.getByRole('button', { name: 'Fewer filters' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('an invalid filter unfolds the others, so its error can’t stay hidden', async () => {
  serveEvents(eventPage([anEvent()]));
  renderApp('/');
  await userEvent.type(screen.getByLabelText('Lowest price (₹)'), 'cheap');

  await userEvent.click(screen.getByRole('button', { name: 'Search' }));

  expect(await screen.findByRole('button', { name: 'Fewer filters' })).toBeInTheDocument();
  expect(screen.getByLabelText('Lowest price (₹)')).toHaveAccessibleDescription(
    'Enter an amount in rupees, like 499.',
  );
});

test.each(['beside the form', 'in the empty list'])(
  'clearing the filters %s moves the focus to the heading, as the link is gone',
  async (place) => {
    serveEvents(eventPage([]));
    renderApp('/?name=raga');
    await screen.findByRole('heading', { name: 'No events match these filters' });
    const links = screen.getAllByRole('link', { name: 'Clear filters' });

    await userEvent.click(links[place === 'beside the form' ? 0 : 1]!);

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  },
);

test('a search without results is announced', async () => {
  serveEvents(eventPage([]));
  renderApp('/?name=raga');

  await waitFor(() =>
    expect(screen.getAllByRole('status').map((region) => region.textContent)).toContain(
      'No events found',
    ),
  );
});

test('a refused search hides the results of the one before until the form is corrected', async () => {
  serveEvents(eventPage([anEvent({ name: 'Monsoon Raga' })]));
  renderApp('/');
  await screen.findByRole('heading', { name: 'Monsoon Raga' });
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-20' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-19' } });

  await userEvent.click(screen.getByRole('button', { name: 'Search' }));

  expect(await screen.findByRole('heading', { name: 'Check your filters' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Monsoon Raga' })).not.toBeInTheDocument();
  expect(screen.queryByText('1 event')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-21' } });

  expect(await screen.findByRole('heading', { name: 'Monsoon Raga' })).toBeInTheDocument();
});

test.each([
  ['From', 'To', '2026-12-20', '2026-12-19', '2026-12-18'],
  ['Lowest price (₹)', 'Highest price (₹)', '1000', '500', '100'],
])(
  'correcting “%s” clears the error on “%s”, so the results come back',
  async (lower, upper, start, end, corrected) => {
    serveEvents(eventPage([anEvent({ name: 'Monsoon Raga' })]));
    renderApp('/');
    fireEvent.change(screen.getByLabelText(lower), { target: { value: start } });
    fireEvent.change(screen.getByLabelText(upper), { target: { value: end } });
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('heading', { name: 'Check your filters' });

    fireEvent.change(screen.getByLabelText(lower), { target: { value: corrected } });

    expect(await screen.findByRole('heading', { name: 'Monsoon Raga' })).toBeInTheDocument();
    expect(screen.getByLabelText(upper)).not.toHaveAccessibleDescription();
  },
);
