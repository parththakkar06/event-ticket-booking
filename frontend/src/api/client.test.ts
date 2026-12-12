import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { tokenStorage } from '../auth/tokenStorage';
import { errorResponse } from '../test/errorResponse';
import { server } from '../test/server';
import { apiRequest } from './client';
import { ApiError } from './errors';

describe('a successful request', () => {
  test('returns the JSON body and sends the stored token', async () => {
    tokenStorage.set('a-token');
    let authorization: string | null = null;
    server.use(
      http.get('http://api.test/api/auth/me', ({ request }) => {
        authorization = request.headers.get('Authorization');
        return HttpResponse.json({ name: 'Asha Rao' });
      }),
    );

    await expect(apiRequest('/api/auth/me')).resolves.toEqual({ name: 'Asha Rao' });
    expect(authorization).toBe('Bearer a-token');
  });
});

test('sends a JSON body and extra headers', async () => {
  let received: unknown;
  server.use(
    http.post('http://api.test/api/events/e1/book', async ({ request }) => {
      received = {
        type: request.headers.get('Content-Type'),
        key: request.headers.get('Idempotency-Key'),
        body: await request.text(),
      };
      return HttpResponse.json({ id: 'b1' }, { status: 201 });
    }),
  );

  await apiRequest('/api/events/e1/book', {
    method: 'POST',
    body: { tickets: 2 },
    headers: { 'Idempotency-Key': 'key-1' },
  });

  expect(received).toEqual({ type: 'application/json', key: 'key-1', body: '{"tickets":2}' });
});

describe('a failed request', () => {
  test('rejects with the code, message and details from the error envelope', async () => {
    const details = [{ field: 'tickets', message: 'Must be at least 1.' }];
    server.use(
      http.get('http://api.test/api/events', () =>
        errorResponse(422, { code: 'VALIDATION_ERROR', message: 'Invalid fields.', details }),
      ),
    );

    const error: unknown = await apiRequest('/api/events').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Invalid fields.', details });
  });

  test('rejects with NETWORK_ERROR when the server cannot be reached', async () => {
    server.use(http.get('http://api.test/api/events', () => HttpResponse.error()));

    await expect(apiRequest('/api/events')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  test('rejects with UNEXPECTED_RESPONSE when the body is not our envelope', async () => {
    // What a hosting proxy sends when the API behind it is down.
    server.use(
      http.get('http://api.test/api/events', () =>
        HttpResponse.html('<h1>Bad gateway</h1>', { status: 502 }),
      ),
    );

    await expect(apiRequest('/api/events')).rejects.toMatchObject({ code: 'UNEXPECTED_RESPONSE' });
  });
});

test('resolves with nothing for a 204 response', async () => {
  server.use(
    http.delete('http://api.test/api/events/e1', () => new HttpResponse(null, { status: 204 })),
  );

  await expect(apiRequest('/api/events/e1', { method: 'DELETE' })).resolves.toBeUndefined();
});

describe('an UNAUTHENTICATED response', () => {
  const rejectToken = () =>
    errorResponse(401, { code: 'UNAUTHENTICATED', message: 'Token expired.' });

  test('clears the stored token', async () => {
    tokenStorage.set('expired');
    server.use(http.get('http://api.test/api/events', rejectToken));

    await expect(apiRequest('/api/events')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(tokenStorage.get()).toBeNull();
  });

  test('keeps a newer token stored while the request was running', async () => {
    tokenStorage.set('old');
    server.use(
      http.get('http://api.test/api/events', () => {
        tokenStorage.set('new'); // the user logged in again meanwhile
        return rejectToken();
      }),
    );

    await expect(apiRequest('/api/events')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(tokenStorage.get()).toBe('new');
  });
});
