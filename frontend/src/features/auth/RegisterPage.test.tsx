import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, test } from 'vitest';
import type { ErrorEnvelope } from '../../api/errors';
import { tokenStorage } from '../../auth/tokenStorage';
import { errorResponse } from '../../test/errorResponse';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';
import { asha, logInAs, tokenResponse } from '../../test/users';

const REGISTER = 'http://api.test/api/auth/register';

async function submit(name: string, email: string, password: string) {
  if (name) await userEvent.type(screen.getByLabelText('Name'), name);
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

/** Accepts any registration and records what was sent. */
function acceptRegistration() {
  const received: unknown[] = [];
  server.use(
    http.post(REGISTER, async ({ request }) => {
      received.push(await request.json());
      return HttpResponse.json(tokenResponse(asha), { status: 201 });
    }),
    http.get('http://api.test/api/auth/me', () => HttpResponse.json(asha)),
  );
  return received;
}

test('a new user registers from the login page and lands where they were going', async () => {
  const received = acceptRegistration();
  const { location } = renderApp('/login?next=%2Fbookings');
  await userEvent.click(screen.getByRole('link', { name: 'Create an account' }));

  await submit('Asha Rao', 'asha@example.com', 'correct horse 42');

  await waitFor(() => expect(location()).toBe('/bookings'));
  expect(received).toEqual([
    { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse 42' },
  ]);
  expect(tokenStorage.get()).toBe('token-of-Asha Rao');
});

test('an invalid form explains each field and sends nothing', async () => {
  const received = acceptRegistration();
  renderApp('/register');

  await submit('   ', 'asha', 'short');

  expect(await screen.findByText('Enter your name.')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter an email address, like name@example.com.',
  );
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
    'Use at least 8 characters.',
  );
  expect(received).toEqual([]);
});

function rejectRegistration(status: number, error: ErrorEnvelope['error']) {
  server.use(http.post(REGISTER, () => errorResponse(status, error)));
}

test('field errors from the server appear under the right inputs', async () => {
  rejectRegistration(422, {
    code: 'VALIDATION_ERROR',
    message: 'The request has invalid fields.',
    details: [{ field: 'email', message: 'The domain name is not valid.' }],
  });
  renderApp('/register');

  await submit('Asha Rao', 'asha@example..com', 'correct horse 42');

  expect(await screen.findByText('The domain name is not valid.')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'The domain name is not valid.',
  );
  expect(screen.getByLabelText('Password')).toBeValid();
});

test('a taken email is explained under the email field', async () => {
  rejectRegistration(409, { code: 'EMAIL_ALREADY_REGISTERED', message: 'raw server text' });
  renderApp('/register');

  await submit('Asha Rao', 'asha@example.com', 'correct horse 42');

  await waitFor(() =>
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'An account with this email already exists. Log in instead.',
    ),
  );
});

test.each<[string, number, ErrorEnvelope['error'], string]>([
  [
    'too many attempts',
    429,
    { code: 'RATE_LIMITED', message: 'raw server text' },
    'Too many attempts. Wait a minute, then try again.',
  ],
  [
    'a field error for a field the form doesn’t have',
    422,
    {
      code: 'VALIDATION_ERROR',
      message: 'raw server text',
      details: [{ field: 'surprise', message: 'raw' }],
    },
    'Some of the details aren’t valid. Check them and try again.',
  ],
])('%s is explained above the button', async (_, status, error, message) => {
  rejectRegistration(status, error);
  renderApp('/register');

  await submit('Asha Rao', 'asha@example.com', 'correct horse 42');

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
});

test('someone already logged in goes straight to the app', async () => {
  logInAs(asha);
  const { location } = renderApp('/register');

  await waitFor(() => expect(location()).toBe('/'));
});
