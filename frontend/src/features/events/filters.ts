import type { Category } from '../../api/types';

/** The search form's values, as typed. An empty string means "any". */
export interface Filters {
  name: string;
  venue: string;
  category: Category | '';
  /** Local calendar days, such as 2026-12-20. */
  from: string;
  to: string;
  /** Rupees, such as 499 or 499.50. */
  min: string;
  max: string;
}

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
  return { ...NO_FILTERS, name: params.get('name') ?? '' };
}
