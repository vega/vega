import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('extentIndex calculates array extent indices', () => {
  assert.deepStrictEqual(vega.extentIndex([0, 0, 0]), [0, 0]);
  assert.deepStrictEqual(vega.extentIndex([4, -1, 2]), [1, 0]);
  assert.deepStrictEqual(vega.extentIndex([4, -1, null, undefined, NaN, 2]), [1, 0]);
  assert.deepStrictEqual(vega.extentIndex([]), [-1, -1]);
  assert.deepStrictEqual(vega.extentIndex([null, undefined, NaN]), [-1, -1]);
});
