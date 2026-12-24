import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('pad pads strings', () => {
  // should increase string length
  assert.strictEqual(vega.pad('12345', 8), '12345   ');
  assert.strictEqual(vega.pad('12345', 8, '!'), '12345!!!');

  // should return longer inputs as-is
  assert.strictEqual(vega.pad('12345', 3), '12345');

  // should respect align argument
  assert.strictEqual(vega.pad('12345', 8, ' ', 'right'),  '12345   ');
  assert.strictEqual(vega.pad('12345', 8, ' ', 'left'),   '   12345');
  assert.strictEqual(vega.pad('12345', 8, ' ', 'center'), ' 12345  ');
});

test('pad pads numbers', () => {
  // should increase string length
  assert.strictEqual(vega.pad(12345, 8), '12345   ');
  assert.strictEqual(vega.pad(12345, 8, '!'), '12345!!!');

  // should return longer inputs as-is
  assert.strictEqual(vega.pad(12345, 3), '12345');

  // should respect align argument
  assert.strictEqual(vega.pad(12345, 8, ' ', 'right'),  '12345   ');
  assert.strictEqual(vega.pad(12345, 8, ' ', 'left'),   '   12345');
  assert.strictEqual(vega.pad(12345, 8, ' ', 'center'), ' 12345  ');
});
