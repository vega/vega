import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('scheme registers a single color scheme', () => {
  var name = 'rgb',
      colors = ['#f00', '#0f0', '#00f'];

  assert.strictEqual(vega.scheme(name), undefined);
  vega.scheme(name, colors);
  assert.deepStrictEqual(vega.scheme(name), colors);
});
