import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('array wraps values in an array', () => {
  // should return an empty array for null argument
  assert.deepStrictEqual(vega.array(null), []);

  // should return an empty array for undefined argument
  assert.deepStrictEqual(vega.array(), []);

  // should return an unmodified array argument
  const value = [1, 2, 3];
  assert.strictEqual(vega.array(value), value);

  // should return an array for non-array argument
  assert.deepStrictEqual(vega.array(1), [1]);
});
