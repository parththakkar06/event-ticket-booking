import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { tokenStorage } from './auth/tokenStorage';
import { bookingPage, serveBookings } from './test/bookings';
import { anEvent, eventPage, serveEvents } from './test/events';
import { errorResponse } from './test/errorResponse';
import { renderApp } from './test/renderApp';
import { server } from './test/server';
import { admin, asha, logInAs } from './test/users';

beforeEach(() => void serveBookings(bookingPage([])));

describe('without a token', () => {
  test('a protected page redirects to login and remembers where the user was going', () => {
    const { location } = renderApp('/bookings?offset=20');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Log in');
    expect(location()).toBe('/login?next=%2Fbookings%3Foffset%3D20');
  });

  test('the home page redirects to login too', () => {
    const { location } = renderApp('/');

    expect(location()).toBe('/login?next=%2F');
  });
});

describe('with a token', () => {
  test('a protected page is shown', () => {
    logInAs(asha);
    renderApp('/bookings');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My bookings');
  });

  test('a token the API rejects leads back to login with the return path', async () => {
    tokenStorage.set('expired');
    server.use(
      http.get('http://api.test/api/auth/me', () =>
        errorResponse(401, { code: 'UNAUTHENTICATED', message: 'Token expired.' }),
      ),
    );
    const { location } = renderApp('/bookings');

    await waitFor(() => expect(location()).toBe('/login?next=%2Fbookings'));
  });

  test('logging out leads to a plain login page', async () => {
    logInAs(asha);
    const { location } = renderApp('/bookings');

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(tokenStorage.get()).toBeNull();
    expect(location()).toBe('/login');
  });

  test('the next person to log in never sees the last one’s data', async () => {
    logInAs(asha);
    const { unmount, queryClient } = renderApp('/bookings');
    await screen.findByText('Asha Rao');
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    unmount();

    logInAs(admin);
    renderApp('/bookings', queryClient);

    expect(screen.queryByText('Asha Rao')).not.toBeInTheDocument();
    expect(await screen.findByText('Meera Iyer')).toBeInTheDocument();
  });
});

describe('admin pages', () => {
  test('are linked and shown for an admin', async () => {
    logInAs(admin);
    renderApp('/');

    await userEvent.click(await screen.findByRole('link', { name: 'Manage events' }));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Manage events');
  });

  test('are not linked for other users', async () => {
    logInAs(asha);
    renderApp('/');

    await screen.findByText('Asha Rao');
    expect(screen.getByRole('link', { name: 'My bookings' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  test('tell other users they are not allowed', async () => {
    logInAs(asha);
    renderApp('/admin/events');

    expect(await screen.findByRole('heading', { name: 'Admins only' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
  });

  test('say so while the role is loading', () => {
    logInAs(admin);
    renderApp('/admin/events');

    expect(screen.getByText('Checking your access…')).toBeInTheDocument();
  });

  test('offer another try when the role can’t be loaded', async () => {
    logInAs(admin);
    server.use(
      http.get('http://api.test/api/auth/me', () =>
        errorResponse(500, { code: 'INTERNAL_ERROR', message: 'raw' }),
      ),
    );
    renderApp('/admin/events');
    expect(
      await screen.findByText('Something went wrong on our side. Try again in a moment.'),
    ).toBeInTheDocument();

    logInAs(admin);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument();
  });
});

test('an unknown address shows a page with a way back', () => {
  renderApp('/no-such-page');

  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
});

test('every page checks whether the server is awake', async () => {
  const checked = vi.fn();
  server.use(
    http.get('http://api.test/api/health', () => {
      checked();
      return HttpResponse.json({ status: 'ok' });
    }),
  );
  renderApp('/login');

  await waitFor(() => expect(checked).toHaveBeenCalled());
});

describe('moving between pages', () => {
  test('the new page’s heading takes the focus and names the tab', async () => {
    logInAs(asha);
    serveEvents(eventPage([]));
    renderApp('/');
    await screen.findByRole('heading', { name: 'No upcoming events' });
    expect(document.body).toHaveFocus(); // nothing has moved yet
    expect(document.title).toBe('Upcoming events | Event Ticket Booking');

    await userEvent.click(screen.getByRole('link', { name: 'My bookings' }));

    expect(screen.getByRole('heading', { level: 1, name: 'My bookings' })).toHaveFocus();
    expect(document.title).toBe('My bookings | Event Ticket Booking');
  });

  test('so does a heading that has to wait for its data', async () => {
    const raga = anEvent({ name: 'Monsoon Raga' });
    logInAs(admin);
    serveEvents(eventPage([raga]));
    server.use(http.get(`http://api.test/api/events/${raga.id}`, () => HttpResponse.json(raga)));
    renderApp('/admin/events');

    await userEvent.click(await screen.findByRole('link', { name: 'Edit Monsoon Raga' }));

    expect(await screen.findByRole('heading', { name: 'Edit Monsoon Raga' })).toHaveFocus();
  });
});
