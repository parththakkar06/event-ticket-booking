import { expect, test } from 'vitest';
import { readPage } from './paging';

test.each([
  ['page=3', 3],
  ['', 1],
  ['page=0', 1],
  ['page=-2', 1],
  ['page=1.5', 1],
  ['page=two', 1],
  ['page=999', 999],
  ['page=1000', 1],
  ['page=99999999999999999999', 1],
])('reads %j as page %i', (query, page) => {
  expect(readPage(new URLSearchParams(query))).toBe(page);
});
