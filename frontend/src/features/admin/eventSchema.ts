import { z } from 'zod';
import type { EventCreate } from '../../api/types';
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
  seats_available: seatCount,
});

export type EventFormValues = z.infer<typeof eventSchema>;

export function toRequest(values: EventFormValues): EventCreate {
  return {
    ...values,
    // Without an offset, Date reads it as local time.
    starts_at: new Date(values.starts_at).toISOString(),
    price_paise: toPaise(values.price_paise),
    seats_available: Number(values.seats_available),
  };
}
