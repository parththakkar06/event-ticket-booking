/**
 * The page number in the URL, counted from 1. Anything else means page 1. Three digits at
 * most, which keeps every offset under the API's limit of 100 000.
 */
export function readPage(params: URLSearchParams): number {
  const page = params.get('page') ?? '';
  return /^[1-9]\d{0,2}$/.test(page) ? Number(page) : 1;
}
