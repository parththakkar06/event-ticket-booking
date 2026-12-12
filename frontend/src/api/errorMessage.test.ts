import { expect, test } from 'vitest';
import { errorMessage } from './errorMessage';
import { ApiError } from './errors';

test('explains an API error from its code, not from the server message', () => {
  const error = new ApiError('INSUFFICIENT_SEATS', 'raw server text');

  expect(errorMessage(error)).toBe(
    'There aren’t that many seats left. Choose fewer tickets and try again.',
  );
});

test.each([
  ['a code this version does not know', new ApiError('BRAND_NEW' as never, 'raw')],
  ['a bug in our own code', new TypeError('x is undefined')],
])('falls back to a general message for %s', (_, error) => {
  expect(errorMessage(error)).toBe('Something went wrong. Try again in a moment.');
});
