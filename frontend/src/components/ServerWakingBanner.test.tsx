import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../api/queryClient';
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
