import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bootstrapCI } from '../index.js';

test('bootstrapCI returns array of undefined for empty data', () => {
  const ci = bootstrapCI([], 1000, 0.05);
  assert.deepStrictEqual(ci, [undefined, undefined]);
});
