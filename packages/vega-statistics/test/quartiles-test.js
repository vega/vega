import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quartiles } from '../index.js';

test('quartiles calculates quartile values', () => {
  // unsorted
  const a = [9, 7, 8, 1, 2, 3, 4, 5, 6];

  // with number array
  assert.deepStrictEqual([3, 5, 7], quartiles(a));

  // with object array
  assert.deepStrictEqual([3, 5, 7], quartiles(a.map(_ => ({v:_})), _ => _.v));
});

test('quartiles ignores invalid values', () => {
  // unsorted
  const a = [9, 7, null, 8, 1, NaN, 2, 3, undefined, 4, 5, '', 6];

  // with number array
  assert.deepStrictEqual([3, 5, 7], quartiles(a));

  // with object array
  assert.deepStrictEqual([3, 5, 7], quartiles(a.map(_ => ({v:_})), _ => _.v));
});
