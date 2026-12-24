import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('peek returns last element of a sequence', () => {
  assert.strictEqual(vega.peek([1]), 1);
  assert.strictEqual(vega.peek([1,2,3]), 3);
  assert.strictEqual(vega.peek([]), undefined);
  assert.strictEqual(vega.peek('1'), '1');
  assert.strictEqual(vega.peek('123'), '3');
  assert.strictEqual(vega.peek(''), undefined);
});
