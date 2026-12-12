import { expect, test } from 'vitest';
import { anEvent } from '../test/events';
import { availabilityOf } from './eventAvailability';

const startsAt = '2026-12-20T13:30:00Z';

test.each([
  ['just before the start', '2026-12-20T13:29:59.999Z', 5, 'open'],
  ['at the start', '2026-12-20T13:30:00Z', 5, 'started'],
  ['started and sold out', '2026-12-20T14:00:00Z', 0, 'started'],
  ['sold out before the start', '2026-12-20T13:00:00Z', 0, 'soldOut'],
])('%s', (_, now, seats, availability) => {
  const event = anEvent({ starts_at: startsAt, seats_available: seats });

  expect(availabilityOf(event, new Date(now))).toBe(availability);
});
