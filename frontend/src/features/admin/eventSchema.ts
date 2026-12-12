import { z } from 'zod';
import type { EventCreate } from '../../api/types';
import { toPaise } from '../../lib/money';
import { CATEGORIES } from '../events/filters';

/**
 * The form's values, as typed. The fields are named as in the API, so that its errors find
 * them, but the price is in rupees and the start in local time.
 */
export const eventSchema = z.object({
  code: z.string().trim().toUpperCase(),
  name: z.string().trim(),
  venue: z.string().trim(),
  category: z.enum(CATEGORIES, 'Choose a category.'),
  /** Such as 2026-12-20T19:00. */
  starts_at: z.string(),
  price_paise: z.string().trim(),
  seats_available: z.string().trim(),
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
