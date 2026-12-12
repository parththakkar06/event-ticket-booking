import { expect, test } from 'vitest';
import { formatPrice } from './money';

test.each([
  [120000, '₹1,200'],
  [49950, '₹499.50'],
  [10000000, '₹1,00,000'],
  [0, 'Free'],
])('shows %i paise as %s', (paise, text) => {
  expect(formatPrice(paise)).toBe(text);
});
