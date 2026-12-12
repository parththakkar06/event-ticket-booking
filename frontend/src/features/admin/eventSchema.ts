import { z } from 'zod';
import type { Event, EventCreate, EventUpdate } from '../../api/types';
import { toLocalInput } from '../../lib/dates';
import { toPaise } from '../../lib/money';
import { CATEGORIES } from '../events/filters';

const SEATS = 'Enter a whole number from 1 to 1,00,000.';

const text = z
  .string()
  .trim()
  .min(1, 'Enter 1 to 120 characters.')
  .max(120, 'Enter 1 to 120 characters.');

/** A number of seats, as typed. */
export const seatCount = z
  .string()
  .trim()
  .regex(/^\d+$/, SEATS)
  .refine((seats) => Number(seats) >= 1 && Number(seats) <= 100_000, SEATS);

/**
 * The form's values, as typed. The fields are named as in the API, so that its errors find
 * them, but the price is in rupees and the start in local time.
 */
export const eventSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'Use 3 to 20 letters, digits or hyphens.'),
  name: text,
  venue: text,
  category: z.enum(CATEGORIES, 'Choose a category.'),
  /** Such as 2026-12-20T19:00. */
  starts_at: z
    .string()
    .min(1, 'Enter a date and time.')
    .refine(
      (local) => new Date(local) > new Date() && local < '2100',
      'Choose a time in the future, before 2100.',
    ),
  price_paise: z
    .string()
    .trim()
    .regex(/^\d{1,6}(\.\d{1,2})?$/, 'Enter an amount in rupees, like 499, or 0 for free.')
    .refine((rupees) => Number(rupees) <= 100_000, 'Enter at most 1,00,000.'),
  /** Only for a new event. */
  seats_available: seatCount.optional(),
});

export type EventFormValues = z.infer<typeof eventSchema>;

/** The form's values for `event`. Its seats change elsewhere, so they aren't there (A8). */
export function toFormValues(event: Event): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    starts_at: toLocalInput(event.starts_at),
    price_paise: String(event.price_paise / 100),
  };
}

/** What to send to create an event, or to change `event`. */
export function toRequest(
  { starts_at, price_paise, seats_available, ...texts }: EventFormValues,
  event?: Event,
): EventCreate | EventUpdate {
  // The input drops seconds, so a start that wasn't touched is sent back as it came.
  const isSameStart = event && starts_at === toLocalInput(event.starts_at);
  return {
    ...texts,
    // Without an offset, Date reads it as local time.
    starts_at: isSameStart ? event.starts_at : new Date(starts_at).toISOString(),
    price_paise: toPaise(price_paise),
    ...(!event && { seats_available: Number(seats_available) }),
  };
}
