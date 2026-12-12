import { describe, expect, test } from 'vitest';
import { NO_FILTERS, readFilters, toApiQuery } from './filters';

describe('toApiQuery', () => {
  test('leaves out empty filters and trims text', () => {
    const query = toApiQuery({ ...NO_FILTERS, name: ' raga ', venue: '  ', category: 'concert' });

    expect(Object.fromEntries(query)).toEqual({ name: 'raga', category: 'concert' });
  });

  test('covers both local days completely', () => {
    const query = toApiQuery({ ...NO_FILTERS, from: '2026-12-19', to: '2026-12-20' });

    // Midnight in India is 18:30 UTC on the day before.
    expect(Object.fromEntries(query)).toEqual({
      date_from: '2026-12-18T18:30:00.000Z',
      date_to: '2026-12-20T18:29:59.999Z',
    });
  });

  test('turns rupees into paise', () => {
    const query = toApiQuery({ ...NO_FILTERS, min: '0', max: '1136.10' });

    // 1136.10 * 100 is 113609.99999999999 in floating point.
    expect(Object.fromEntries(query)).toEqual({ min_price_paise: '0', max_price_paise: '113610' });
  });
});

describe('readFilters', () => {
  test('reads every filter from the URL', () => {
    const url =
      'name=raga&venue=Mumbai&category=concert&from=2026-12-19&to=2026-12-20&min=0&max=499.50';

    expect(readFilters(new URLSearchParams(url))).toEqual({
      name: 'raga',
      venue: 'Mumbai',
      category: 'concert',
      from: '2026-12-19',
      to: '2026-12-20',
      min: '0',
      max: '499.50',
    });
  });

  test('ignores values outside the API’s limits', () => {
    const beyond = 'from=1999-12-31&to=2101-01-01&min=100001&max=100000.01';
    expect(readFilters(new URLSearchParams(beyond))).toEqual(NO_FILTERS);

    const { max } = readFilters(new URLSearchParams('max=100000'));
    expect(max).toBe('100000');
  });

  test('ignores values that make no sense', () => {
    const url = `name=${'x'.repeat(101)}&category=opera&from=2026-02-31&to=soon&min=-5&max=99999999`;

    expect(readFilters(new URLSearchParams(url))).toEqual(NO_FILTERS);
  });
});
