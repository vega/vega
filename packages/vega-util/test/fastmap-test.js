import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('fastmap maps keys to values', () => {
  const m = vega.fastmap();

  m.set('foo', 1);
  m.set('bar', 2);
  m.set('baz', 3);

  assert.strictEqual(m.has('foo'), true);
  assert.strictEqual(m.has('bar'), true);
  assert.strictEqual(m.has('baz'), true);
  assert.strictEqual(m.has('bak'), false);

  assert.strictEqual(m.get('foo'), 1);
  assert.strictEqual(m.get('bar'), 2);
  assert.strictEqual(m.get('baz'), 3);
  assert.strictEqual(m.get('bak'), undefined);

  assert.strictEqual(m.size, 3);

  m.delete('foo');
  assert.strictEqual(m.size, 2);
  assert.strictEqual(m.empty, 1);
  assert.strictEqual(m.get('foo'), undefined);

  m.set('foo', 4);
  assert.strictEqual(m.size, 3);
  assert.strictEqual(m.empty, 0);
  assert.strictEqual(m.get('foo'), 4);

  m.delete('bar');
  m.delete('baz');
  assert.strictEqual(m.size, 1);
  assert.strictEqual(m.empty, 2);

  m.clean();
  assert.strictEqual(m.size, 1);
  assert.strictEqual(m.empty, 0);

  m.clear();
  assert.strictEqual(m.size, 0);
  assert.strictEqual(m.empty, 0);
  assert.strictEqual(m.has('foo'), false);
  assert.strictEqual(m.get('foo'), undefined);
});

test('fastmap accepts object as argument', () => {
  const m = vega.fastmap({a:1, b:2});
  assert.strictEqual(m.size, 2);
  assert.strictEqual(m.empty, 0);
  assert.strictEqual(m.has('a'), true);
  assert.strictEqual(m.has('b'), true);
  assert.strictEqual(m.get('a'), 1);
  assert.strictEqual(m.get('b'), 2);
});

test('fastmap supports external clean test', () => {
  const m = vega.fastmap({a:1, b:2, c:1});

  m.test(value => value === 1);
  m.clean();

  assert.strictEqual(m.size, 1);
  assert.strictEqual(m.empty, 0);
  assert.strictEqual(m.has('a'), false);
  assert.strictEqual(m.has('b'), true);
  assert.strictEqual(m.has('c'), false);
  assert.strictEqual(m.get('b'), 2);
});
