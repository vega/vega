import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('extent calculates array extents', () => {
  assert.deepStrictEqual(vega.extent([0, 0, 0]), [0, 0]);
  assert.deepStrictEqual(vega.extent([4, -1, 2]), [-1, 4]);
  assert.deepStrictEqual(vega.extent([4, -1, null, undefined, NaN, 2]), [-1, 4]);
  assert.deepStrictEqual(vega.extent([]), [undefined, undefined]);
  assert.deepStrictEqual(vega.extent([null, undefined, NaN]), [undefined, undefined]);
});

test('extent calculates array extents with an accessor', () => {
  const f = d => d.v;
  assert.deepStrictEqual(vega.extent([{v: 4}, {v: -1}, {v: 2}], f), [-1, 4]);
  assert.deepStrictEqual(vega.extent([{v: null}, {v: 4}, {v: NaN}, {v: -1}], f), [-1, 4]);
  assert.deepStrictEqual(vega.extent([], f), [undefined, undefined]);
  assert.deepStrictEqual(vega.extent([{v: null}, {v: undefined}, {v: NaN}], f), [undefined, undefined]);
});
