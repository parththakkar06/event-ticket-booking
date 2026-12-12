import { expect, test } from 'vitest';
import { formatStart } from './dates';

// The tests run in India's time zone (vite.config.ts).
test('shows a UTC time as a local date and time with its zone', () => {
  // 20:00 UTC is already the next day in India.
  expect(formatStart('2026-12-19T20:00:00Z')).toEqual({
    weekday: 'Sun',
    day: '20',
    monthAndYear: 'Dec 2026',
    time: '1:30 am IST',
  });
});
