import { setupServer } from 'msw/node';

/** The mocked API. Each test adds the handlers it needs with `server.use(...)`. */
export const server = setupServer();
