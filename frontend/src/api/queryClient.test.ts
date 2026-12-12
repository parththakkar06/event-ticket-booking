import { expect, test } from 'vitest';
import { ApiError, type ErrorCode } from './errors';
import { createQueryClient } from './queryClient';

/** How often a query that always fails with `code` is sent. */
async function attempts(code: ErrorCode) {
  let count = 0;
  const query = createQueryClient().fetchQuery({
    queryKey: ['failing'],
    retryDelay: 0,
    // fetchQuery turns retries off unless told otherwise; use the client's own rule.
    retry: createQueryClient().getDefaultOptions().queries?.retry ?? 3,
    queryFn: () => {
      count += 1;
      throw new ApiError(code, 'raw');
    },
  });
  await query.catch(() => undefined);
  return count;
}

test.each<ErrorCode>(['NETWORK_ERROR', 'UNEXPECTED_RESPONSE', 'INTERNAL_ERROR'])(
  'a query that fails with %s is sent up to three times',
  async (code) => {
    expect(await attempts(code)).toBe(3);
  },
);

test.each<ErrorCode>(['UNAUTHENTICATED', 'ADMIN_ONLY', 'EVENT_NOT_FOUND', 'VALIDATION_ERROR'])(
  'a query that fails with %s is sent once, because the answer won’t change',
  async (code) => {
    expect(await attempts(code)).toBe(1);
  },
);
