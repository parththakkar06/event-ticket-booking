import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { expect, test } from 'vitest';
import { tokenStorage } from '../../auth/tokenStorage';
import { errorResponse } from '../../test/errorResponse';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { asha, tokenResponse } from '../../test/users';

const LOGIN = 'http://api.test/api/auth/login';

async function submit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

/** Accepts any login and records what was sent. */
function acceptLogin() {
  const received: unknown[] = [];
  server.use(
    http.post(LOGIN, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(tokenResponse(asha));
    }),
    http.get('http://api.test/api/auth/me', () => HttpResponse.json(asha)),
  );
  return received;
}

test('logging in stores the token and goes to the page the user wanted', async () => {
  const received = acceptLogin();
  const { location } = renderApp('/login?next=%2Fbookings%3Foffset%3D20');

  await submit('asha@example.com', 'correct horse 42');

  await waitFor(() => expect(location()).toBe('/bookings?offset=20'));
  expect(received).toEqual([{ email: 'asha@example.com', password: 'correct horse 42' }]);
  expect(tokenStorage.get()).toBe('token-of-Asha Rao');
});

test('an empty or malformed form explains each field and sends nothing', async () => {
  const received = acceptLogin();
  renderApp('/login');

  await submit('asha', '');

  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter an email address, like name@example.com.',
  );
  expect(screen.getByLabelText('Email')).toBeInvalid();
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
  expect(received).toEqual([]);
});

test('wrong credentials are explained and the form can be tried again', async () => {
  server.use(
    http.post(LOGIN, () =>
      errorResponse(401, { code: 'INVALID_CREDENTIALS', message: 'raw server text' }),
    ),
  );
  renderApp('/login');

  await submit('asha@example.com', 'wrong password');

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'That email and password don’t match. Check both and try again.',
  );
  expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
  expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
});

test('the button is disabled while the login is being sent', async () => {
  server.use(http.post(LOGIN, () => delay('infinite')));
  renderApp('/login');

  await submit('asha@example.com', 'correct horse 42');

  expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled();
});

test('a session that ends after logging out and in again keeps its return path', async () => {
  acceptLogin();
  const { location } = renderApp('/login');
  await submit('asha@example.com', 'correct horse 42');
  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
  await submit('asha@example.com', 'correct horse 42');
  await userEvent.click(await screen.findByRole('link', { name: 'My bookings' }));

  act(() => tokenStorage.clear()); // what the API client does on a 401

  expect(location()).toBe('/login?next=%2Fbookings');
});
