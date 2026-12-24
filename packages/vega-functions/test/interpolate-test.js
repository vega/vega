import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interpolateLinear } from '../index.js';

test('interpolateLinear interpolates within array segments', () => {
  const values = [0, 10, 20];

  assert.strictEqual(interpolateLinear(values, 0), 0);
  assert.strictEqual(interpolateLinear(values, 0.25), 5);
  assert.strictEqual(interpolateLinear(values, 0.5), 10);
  assert.strictEqual(interpolateLinear(values, 0.75), 15);
  assert.strictEqual(interpolateLinear(values, 1), 20);
});

test('interpolateLinear differs from lerp for non-linear control points', () => {
  // lerp would ignore the middle value and return 5 at the midpoint
  assert.strictEqual(interpolateLinear([0, 100, 10], 0.5), 100);
});

test('interpolateLinear clamps out-of-range fractions', () => {
  assert.strictEqual(interpolateLinear([1, 2, 3], -1), 1);
  assert.strictEqual(interpolateLinear([1, 2, 3], 2), 3);
});

test('interpolateLinear handles degenerate input', () => {
  assert.strictEqual(interpolateLinear([7], 0.5), 7);
  assert.strictEqual(interpolateLinear([], 0.5), undefined);
  assert.strictEqual(interpolateLinear(null, 0.5), undefined);
});
