import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pluck } from '../index.js';

test('pluck plucks values from an array', () => {
  const data = [
    { foo: 1, bar: { baz: 'a' }},
    { foo: 2, bar: { baz: 'b' }},
    { foo: 3, bar: { baz: 'c' }}
  ];
  assert.deepStrictEqual(pluck(data, 'foo'), [1, 2, 3]);
  assert.deepStrictEqual(pluck(data, 'bar.baz'), ['a', 'b', 'c']);
  assert.deepStrictEqual(pluck(data, 'bop'), [undefined, undefined, undefined]);
});