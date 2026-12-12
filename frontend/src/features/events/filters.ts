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
  return new URLSearchParams({ ...filters });
}
