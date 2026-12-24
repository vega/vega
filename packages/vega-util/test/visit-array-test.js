import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('visitArray should visit arrays', () => {
  // check visited item count
  function run(array, filter) {
    let count = 0;
    vega.visitArray(array, filter, () => { ++count; });
    return count;
  }
  assert.strictEqual(run(null), 0);
  assert.strictEqual(run(undefined), 0);
  assert.strictEqual(run([]), 0);
  assert.strictEqual(run([1,2,3]), 3);
  assert.strictEqual(run([1,2,3], x => x > 1), 2);

  // check value transformation
  vega.visitArray([1,2,3],
    x => x * x,
    (value, i, array) => {
      assert.strictEqual(value, array[i] * array[i]);
    });
});
