import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, luminance } from '../index.js';

test('luminance calculation extremes', () => {
  assert.strictEqual(luminance('#000000'), 0);
  assert.strictEqual(luminance('#FFFFFF'), 1);
});

test('contrast calculation extremes', () => {
  assert.strictEqual(contrast('black', 'white'), 21);
  assert.strictEqual(contrast('black', 'black'), 1);
});
