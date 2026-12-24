import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Handler} from '../index.js';

test('Handler should support argument free constructor', () => {
  const h = new Handler();
  assert.strictEqual(h._active, null);
  assert.ok(h._handlers);
});

test('Handler should initialize', () => {
  const el = {};
  const obj = {};
  const o = [1, 1];
  const h = new Handler();
  const s = h.initialize(el, o, obj);
  assert.strictEqual(s, h);
  assert.strictEqual(h._el, el);
  assert.strictEqual(h._obj, obj);
  assert.deepStrictEqual(h._origin, o);

  h.initialize(el, o);
  assert.strictEqual(h._obj, null);
  assert.strictEqual(h.on(), undefined);
  assert.strictEqual(h.off(), undefined);
});

test('Handler should parse event names', () => {
  const h = new Handler();
  assert.strictEqual(h.eventName('touchstart'), 'touchstart');
  assert.strictEqual(h.eventName('click.foo'), 'click');
});

test('Handler should return array of handlers', () => {
  const obj = {};
  let h = new Handler();
  assert.deepStrictEqual(h.handlers(), []);
  h._handlers = {'click':[obj]};
  h = h.handlers();
  assert.strictEqual(h && h.length, 1);
  assert.strictEqual(h[0], obj);
});
