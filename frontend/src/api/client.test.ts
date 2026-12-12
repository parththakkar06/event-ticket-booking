import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { tokenStorage } from '../auth/tokenStorage';
import { server } from '../test/server';
import { apiRequest } from './client';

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
