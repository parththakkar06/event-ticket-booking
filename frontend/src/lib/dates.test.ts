import { expect, test } from 'vitest';
import { formatStart, formatStartLine } from './dates';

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

test('a date and time in one line can only wrap between the two, never inside one', () => {
  const line = formatStartLine('2026-12-19T20:00:00Z');

  // \u00a0 is a space that a line can't break at.
  expect(line).toBe('Sun, 20\u00a0Dec\u00a02026, 1:30\u00a0am\u00a0IST');
});
