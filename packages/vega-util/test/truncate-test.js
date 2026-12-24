import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('truncate truncates strings', () => {
  // should reduce string length
  assert.strictEqual(vega.truncate('123456789', 5), '1234…');
  assert.strictEqual(vega.truncate('123456789', 5, null, ''), '12345');

  // should respect position argument
  assert.strictEqual(vega.truncate('123456789', 5, 'right'), '1234…');
  assert.strictEqual(vega.truncate('123456789', 5, 'left'), '…6789');
  assert.strictEqual(vega.truncate('123456789', 5, 'center'), '12…89');
});

test('truncate truncates numbers', () => {
  // should reduce length
  assert.strictEqual(vega.truncate(123456789, 5), '1234…');
  assert.strictEqual(vega.truncate(123456789, 5, null, ''), '12345');

  // should respect position argument
  assert.strictEqual(vega.truncate(123456789, 5, 'right'), '1234…');
  assert.strictEqual(vega.truncate(123456789, 5, 'left'), '…6789');
  assert.strictEqual(vega.truncate(123456789, 5, 'center'), '12…89');
});
