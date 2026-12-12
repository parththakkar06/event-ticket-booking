import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/**
 * The mocked API. Each test adds the handlers it needs with `server.use(...)`; only the
 * health check, which every page load makes, has a default answer.
 */
export const server = setupServer(
  http.get('http://api.test/api/health', () => HttpResponse.json({ status: 'ok' })),
);
