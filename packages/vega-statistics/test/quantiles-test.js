import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quantiles } from '../index.js';

test('quantiles calculates quantile values', () => {
  // unsorted
  const a = [9, 7, 8, 1, 2, 3, 4, 5, 6];

  // with number array
  assert.deepStrictEqual([3, 5, 7], quantiles(a, [0.25, 0.5, 0.75]));

  // with object array
  assert.deepStrictEqual([3, 5, 7], quantiles(
    a.map(_ => ({v:_})),
    [0.25, 0.5, 0.75],
    _ => _.v
  ));
});
