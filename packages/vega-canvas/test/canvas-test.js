import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import * as canvas from 'canvas';

test('Canvas loader loads node canvas', () => {
  let c = vega.canvas(10, 20);
  assert.ok(c);
  assert.ok(c.getContext);
  assert.strictEqual(c.width, 10);
  assert.strictEqual(c.height, 20);
  assert.strictEqual(vega.image(), canvas.Image);

  c = vega.canvas();
  assert.strictEqual(c.width, 0);
  assert.strictEqual(c.height, 0);
});
