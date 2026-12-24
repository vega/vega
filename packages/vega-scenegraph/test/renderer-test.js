import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Renderer} from '../index.js';

test('Renderer should support argument free constructor', () => {
  const r = new Renderer();
  assert.strictEqual(r._el, null);
  assert.strictEqual(r._bgcolor, null);
});

test('Renderer should initialize', () => {
  const el = {};
  const o = [1, 1];
  const r = new Renderer();
  const s = r.initialize(el, 1, 2, o);
  assert.strictEqual(s, r);
  assert.strictEqual(r._el, el);
  assert.strictEqual(r.element(), el);
  assert.strictEqual(r._width, 1);
  assert.strictEqual(r._height, 2);
  assert.deepStrictEqual(r._origin, o);
});

test('Renderer should resize', () => {
  const o = [10, 10];
  const r = new Renderer();
  const s = r.resize(100, 200, o);
  assert.strictEqual(s, r);
  assert.strictEqual(r._width, 100);
  assert.strictEqual(r._height, 200);
  assert.deepStrictEqual(r._origin, o);
});

test('Renderer should set background color', () => {
  const r = new Renderer();
  const s = r.background('steelblue');
  assert.strictEqual(s, r);
  assert.strictEqual(r._bgcolor, 'steelblue');
});

test('Renderer should use zero-padding if none is provided', () => {
  const r = new Renderer().resize(100, 200, null);
  assert.deepStrictEqual(r._origin, [0, 0]);
});

test('Renderer should return self from render method', () => {
  const r = new Renderer();
  const s = r.render();
  assert.strictEqual(s, r);
});
