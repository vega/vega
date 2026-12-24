import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
var bandScale = vega.scale('band');

test('band.invert inverts single value', () => {
  const s = bandScale().domain(['foo', 'bar']);

  // ascending range
  s.range([0,2]);
  assert.deepStrictEqual(s.invert(-1),  undefined);
  assert.deepStrictEqual(s.invert(0.0), 'foo');
  assert.deepStrictEqual(s.invert(0.5), 'foo');
  assert.deepStrictEqual(s.invert(1.0), 'bar');
  assert.deepStrictEqual(s.invert(1.5), 'bar');
  assert.deepStrictEqual(s.invert(2.0), 'bar');
  assert.deepStrictEqual(s.invert(2.1), undefined);

  // ascending range with padding
  s.padding(0.3);
  assert.deepStrictEqual(s.invert(-1),  undefined);
  assert.deepStrictEqual(s.invert(0.0), undefined);
  assert.deepStrictEqual(s.invert(0.5), 'foo');
  assert.deepStrictEqual(s.invert(1.0), undefined);
  assert.deepStrictEqual(s.invert(1.5), 'bar');
  assert.deepStrictEqual(s.invert(2.0), undefined);
  assert.deepStrictEqual(s.invert(2.1), undefined);

  // descending range
  s.padding(0).range([2, 0]);
  assert.deepStrictEqual(s.invert(-1),  undefined);
  assert.deepStrictEqual(s.invert(0.0), 'bar');
  assert.deepStrictEqual(s.invert(0.5), 'bar');
  assert.deepStrictEqual(s.invert(1.0), 'foo');
  assert.deepStrictEqual(s.invert(1.5), 'foo');
  assert.deepStrictEqual(s.invert(2.0), 'foo');
  assert.deepStrictEqual(s.invert(2.1), undefined);

  // descending range with padding
  s.padding(0.3);
  assert.deepStrictEqual(s.invert(-1),  undefined);
  assert.deepStrictEqual(s.invert(0.0), undefined);
  assert.deepStrictEqual(s.invert(0.5), 'bar');
  assert.deepStrictEqual(s.invert(1.0), undefined);
  assert.deepStrictEqual(s.invert(1.5), 'foo');
  assert.deepStrictEqual(s.invert(2.0), undefined);
  assert.deepStrictEqual(s.invert(2.1), undefined);
});

test('band.invertRange inverts value range', () => {
  const s = bandScale().domain(['foo', 'bar']);

  // empty and invalid ranges should fail
  assert.deepStrictEqual(s.invertRange([]), undefined);
  assert.deepStrictEqual(s.invertRange([0, NaN]), undefined);
  assert.deepStrictEqual(s.invertRange([0, undefined]), undefined);
  assert.deepStrictEqual(s.invertRange([0, null]), undefined);
  assert.deepStrictEqual(s.invertRange([NaN, 1]), undefined);
  assert.deepStrictEqual(s.invertRange([undefined, 1]), undefined);
  assert.deepStrictEqual(s.invertRange([null, 1]), undefined);

  // ascending range
  s.range([0, 2]);
  assert.deepStrictEqual(s.invertRange([-2, -1]), undefined);
  assert.deepStrictEqual(s.invertRange([-1, 0]),  ['foo']);
  assert.deepStrictEqual(s.invertRange([0, 0.5]), ['foo']);
  assert.deepStrictEqual(s.invertRange([0, 1]),   ['foo', 'bar']);
  assert.deepStrictEqual(s.invertRange([0, 2]),   ['foo', 'bar']);
  assert.deepStrictEqual(s.invertRange([2, 3]),   ['bar']);
  assert.deepStrictEqual(s.invertRange([3, 4]),   undefined);

  // ascending range with padding
  s.padding(0.3);
  assert.deepStrictEqual(s.invertRange([ -1,   0]),  undefined);
  assert.deepStrictEqual(s.invertRange([0.0, 0.1]),  undefined);
  assert.deepStrictEqual(s.invertRange([0.0, 0.5]), ['foo']);
  assert.deepStrictEqual(s.invertRange([0.5, 1.5]), ['foo', 'bar']);
  assert.deepStrictEqual(s.invertRange([0.9, 1.1]), undefined);
  assert.deepStrictEqual(s.invertRange([1.0, 1.5]), ['bar']);
  assert.deepStrictEqual(s.invertRange([1.9, 2.0]), undefined);

  // descending range
  s.padding(0).range([2, 0]);
  assert.deepStrictEqual(s.invertRange([-2, -1]), undefined);
  assert.deepStrictEqual(s.invertRange([-1, 0]),  ['bar']);
  assert.deepStrictEqual(s.invertRange([0, 0.5]), ['bar']);
  assert.deepStrictEqual(s.invertRange([0, 1]),   ['foo', 'bar']);
  assert.deepStrictEqual(s.invertRange([0, 2]),   ['foo', 'bar']);
  assert.deepStrictEqual(s.invertRange([2, 3]),   ['foo']);
  assert.deepStrictEqual(s.invertRange([3, 4]),   undefined);

  // descending range with padding
  s.padding(0.3);
  assert.deepStrictEqual(s.invertRange([ -1, 0.0]),  undefined);
  assert.deepStrictEqual(s.invertRange([0.0, 0.1]),  undefined);
  assert.deepStrictEqual(s.invertRange([0.0, 0.5]), ['bar']);
  assert.deepStrictEqual(s.invertRange([0.5, 1.5]), ['foo', 'bar']);
  assert.deepStrictEqual(s.invertRange([0.9, 1.1]), undefined);
  assert.deepStrictEqual(s.invertRange([1.0, 1.5]), ['foo']);
  assert.deepStrictEqual(s.invertRange([1.9, 2.0]), undefined);
});
