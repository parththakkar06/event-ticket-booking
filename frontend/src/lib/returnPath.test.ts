import { expect, test } from 'vitest';
import { returnPath } from './returnPath';

test('keeps a path inside the app, with its query string', () => {
  expect(returnPath('/bookings?offset=20')).toBe('/bookings?offset=20');
});

test.each([
  null,
  '',
  'bookings',
  'https://evil.example',
  '//evil.example',
  '/\\evil.example',
  '/\t/evil.example',
  'javascript:alert(1)',
])('falls back to the home page for %j', (next) => {
  expect(returnPath(next)).toBe('/');
});
