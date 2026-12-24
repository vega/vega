import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('repeat repeats strings', () => {
  assert.strictEqual(vega.repeat('1', 0), '');
  assert.strictEqual(vega.repeat('1', 1), '1');
  assert.strictEqual(vega.repeat('1', 3), '111');
  assert.strictEqual(vega.repeat('1', 1), '1');
  assert.strictEqual(vega.repeat('1', -1), '');
  assert.strictEqual(vega.repeat('1'), '');
});
