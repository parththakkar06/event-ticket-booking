import { z } from 'zod';
import type { Category } from '../../api/types';

export const CATEGORIES = [
  'concert',
  'conference',
  'sports',
  'theatre',
] as const satisfies readonly Category[];

const text = z.string().max(100, 'Use at most 100 characters.');
const category = z.enum(['', ...CATEGORIES]);
// The API takes 2000 to 2100 in UTC. A year less at each end is safe in any time zone.
const day = z.union(
  [z.literal(''), z.iso.date().refine((date) => date >= '2001' && date < '2100')],
  'Enter a date from 2001 to 2099.',
);
// Prices go up to ₹1,00,000 (04 §5).
const rupees = z
  .string()
  .trim()
  .regex(/^(\d{1,6}(\.\d{1,2})?)?$/, 'Enter an amount in rupees, like 499.')
  .refine((amount) => Number(amount) <= 100_000, 'Enter at most 1,00,000.');

/** The search form's values, as typed. An empty string means "any". */
export const filterSchema = z
  .object({
    name: text,
    venue: text,
    category,
    /** Local calendar days, such as 2026-12-20. */
    from: day,
    to: day,
    /** Rupees, such as 499 or 499.50. */
    min: rupees,
    max: rupees,
  })
  // The error goes on the upper end, as in the API. Days compare correctly as text.
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['to'],
    message: 'Choose the same day as From, or a later one.',
  })
  .refine(({ min, max }) => !min || !max || Number(min) <= Number(max), {
    path: ['max'],
    message: 'Enter at least the lowest price.',
  });

export type Filters = z.infer<typeof filterSchema>;

export const NO_FILTERS: Filters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  min: '',
  max: '',
};

/** The filters as `GET /api/events/search` takes them: UTC times and paise. */
export function toApiQuery(filters: Filters): URLSearchParams {
  const toUtc = (localTime: string) => new Date(localTime).toISOString();
  // Rounded, because 1136.10 * 100 isn't exactly 113610 in floating point.
  const toPaise = (rupees: string) => String(Math.round(Number(rupees) * 100));

  const query = new URLSearchParams();
  const add = (param: string, value: string, convert = (text: string) => text) => {
    if (value.trim()) query.set(param, convert(value.trim()));
  };
  add('name', filters.name);
  add('venue', filters.venue);
  add('category', filters.category);
  // Without an offset, Date reads these as local time.
  add('date_from', filters.from, (day) => toUtc(`${day}T00:00:00`));
  add('date_to', filters.to, (day) => toUtc(`${day}T23:59:59.999`));
  add('min_price_paise', filters.min, toPaise);
  add('max_price_paise', filters.max, toPaise);
  return query;
}

/** The filters in the page's URL. A value the form couldn't hold is ignored. */
export function readFilters(params: URLSearchParams): Filters {
  const read = <T extends string>(param: string, schema: z.ZodType<T>): T | '' =>
    schema.safeParse(params.get(param) ?? '').data ?? '';
  return {
    name: read('name', text),
    venue: read('venue', text),
    category: read('category', category),
    from: read('from', day),
    to: read('to', day),
    min: read('min', rupees),
    max: read('max', rupees),
  };
}

/** The page's URL query for these filters, the reverse of `readFilters`. */
export function toUrlQuery(filters: Filters): URLSearchParams {
  const used = Object.entries(filters).map(([param, value]) => [param, value.trim()]);
  return new URLSearchParams(used.filter(([, value]) => value));
}
