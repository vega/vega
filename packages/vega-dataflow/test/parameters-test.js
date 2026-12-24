import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('Parameters handles parameter values', () => {
  const p = new vega.Parameters;

  // test initial state
  assert.strictEqual(p.modified('foo'), false);
  assert.strictEqual(p.modified('bar', 1), false);
  assert.strictEqual(p.modified(['foo', 'bar']), false);

  // test scalar parameter
  assert.strictEqual(p.set('foo', -1, 3), p);
  assert.strictEqual(p.modified('foo'), true);
  assert.strictEqual(p.modified('foo', -1), true);
  assert.strictEqual(p.modified('foo', null), true);
  assert.strictEqual(p.modified('foo', undefined), true);
  assert.strictEqual(p.modified('foo', 0), false);
  assert.strictEqual(p.modified('foo', 1), false);
  assert.strictEqual(p.foo, 3);

  // test array parameter
  const bar = ['a', 'b', 'c'];
  assert.strictEqual(p.set('bar', -1, bar), p);
  assert.strictEqual(p.modified('bar'), true);
  assert.strictEqual(p.modified('bar', 0), true);
  assert.strictEqual(p.modified('bar', 1), true);
  assert.strictEqual(p.modified('bar', 2), true);
  assert.strictEqual(p.modified('bar', 3), false);

  // test clear
  assert.strictEqual(p.clear(), p);
  assert.strictEqual(p.modified('foo'), false);
  assert.strictEqual(p.modified('bar'), false);
  assert.strictEqual(p.modified('bar', 0), false);
  assert.strictEqual(p.modified('bar', 1), false);
  assert.strictEqual(p.modified('bar', 2), false);

  // test array index parameter
  assert.strictEqual(p.set('bar', 1, 'd'), p);
  assert.strictEqual(p.modified('foo'), false);
  assert.strictEqual(p.modified('bar'), true);
  assert.strictEqual(p.modified('bar', 0), false);
  assert.strictEqual(p.modified('bar', 1), true);
  assert.strictEqual(p.modified('bar', 2), false);
});

test('Parameters rejects disallowed output names in as parameter', () => {
  const p = new vega.Parameters;

  // cache does not collide with inherited Object.prototype keys
  assert.strictEqual(p.modified('toString'), false);

  // legitimate scalar, array, and null values succeed
  p.set('as', -1, 'value');
  assert.strictEqual(p.as, 'value');
  p.set('as', -1, ['a', null, 'b']);
  assert.deepStrictEqual(p.as, ['a', null, 'b']);
  p.set('as', 1, 'c');
  assert.deepStrictEqual(p.as, ['a', 'c', 'b']);
  p.set('as', -1, null);
  assert.strictEqual(p.as, null);

  // disallowed scalar names throw without mutating existing value
  p.set('as', -1, 'safe');
  for (const bad of ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'then', 'toJSON']) {
    assert.throws(() => p.set('as', -1, bad), /Illegal property/);
  }
  assert.strictEqual(p.as, 'safe');

  // disallowed array elements throw without mutating existing value
  p.set('as', -1, ['x', 'y']);
  assert.throws(() => p.set('as', -1, ['x', '__proto__']), /Illegal property/);
  assert.throws(() => p.set('as', 1, '__proto__'), /Illegal property/);
  assert.throws(() => p.set('as', 1, ['__proto__']), /Illegal property/);
  assert.deepStrictEqual(p.as, ['x', 'y']);

  // non-string objects are rejected without invoking toString
  let coerced = 0;
  const obj = { toString() { ++coerced; return '__proto__'; } };
  assert.throws(() => p.set('as', -1, obj), /Illegal property/);
  assert.strictEqual(coerced, 0);
});
