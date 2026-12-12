import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../api/queryClient';
import { errorResponse } from '../test/errorResponse';
import { server } from '../test/server';
import { ServerWakingBanner } from './ServerWakingBanner';

const HEALTH = 'http://api.test/api/health';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const wait = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));

const banner = () => screen.queryByText(/Waking up the server/);

function renderBanner() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ServerWakingBanner />
    </QueryClientProvider>,
  );
}

test('appears once the server has been silent for two seconds, and goes when it answers', async () => {
  let answer = () => {};
  const awake = new Promise<void>((resolve) => (answer = resolve));
  server.use(
    http.get(HEALTH, async () => {
      await awake;
      return HttpResponse.json({ status: 'ok' });
    }),
  );
  renderBanner();

  await wait(1900);
  expect(banner()).not.toBeInTheDocument();
  await wait(200);
  expect(banner()).toBeInTheDocument();

  answer();
  await wait(100);
  expect(banner()).not.toBeInTheDocument();
});

test('keeps asking while the server refuses, until it answers', async () => {
  let isAwake = false;
  server.use(
    http.get(HEALTH, () =>
      isAwake
        ? HttpResponse.json({ status: 'ok' })
        : errorResponse(503, { code: 'SERVICE_UNAVAILABLE', message: 'Database unreachable.' }),
    ),
  );
  renderBanner();

  await wait(50_000); // a typical cold start
  expect(banner()).toBeInTheDocument();

  isAwake = true;
  await wait(10_000); // the longest gap between two attempts
  expect(banner()).not.toBeInTheDocument();
});
