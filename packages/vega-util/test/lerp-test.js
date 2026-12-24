import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('lerp linearly interpolates numbers', () => {
  const a = [0, 100],
        b = [100, 0];

  // invalid fraction values
  assert.strictEqual(vega.lerp(a, null), 0);
  assert.strictEqual(vega.lerp(a, undefined), 0);
  assert.strictEqual(vega.lerp(a, NaN), 0);

  // increasing array values
  assert.strictEqual(vega.lerp(a, 0.00),   0);
  assert.strictEqual(vega.lerp(a, 0.01),   1);
  assert.strictEqual(vega.lerp(a, 0.20),  20);
  assert.strictEqual(vega.lerp(a, 0.50),  50);
  assert.strictEqual(vega.lerp(a, 0.80),  80);
  assert.strictEqual(vega.lerp(a, 0.99),  99);
  assert.strictEqual(vega.lerp(a, 1.00), 100);
  assert.strictEqual(vega.lerp(a, -1), -100);
  assert.strictEqual(vega.lerp(a,  2),  200);

  // decreasing array values
  assert.strictEqual(vega.lerp(b, 0.00), 100);
  assert.strictEqual(vega.lerp(b, 0.01),  99);
  assert.strictEqual(vega.lerp(b, 0.20),  80);
  assert.strictEqual(vega.lerp(b, 0.50),  50);
  assert.strictEqual(vega.lerp(b, 0.80),  20);
  assert.strictEqual(vega.lerp(b, 0.99),   1);
  assert.strictEqual(vega.lerp(b, 1.00),   0);
  assert.strictEqual(vega.lerp(b, -1),  200);
  assert.strictEqual(vega.lerp(b,  2), -100);
});
