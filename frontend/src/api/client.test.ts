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
