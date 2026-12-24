import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexof, join, lastindexof, replace, reverse, slice, sort } from '../index.js';

test('indexof finds first index', () => {
  assert.deepStrictEqual(indexof([1, 2, 2, 3], 2), [1, 2, 2, 3].indexOf(2));
  assert.strictEqual(indexof('hello world', 'l'), 2);
  assert.throws(() => indexof({indexof: v => v + 1}, 1));
});

test('lastindexof finds last index', () => {
  assert.deepStrictEqual(lastindexof([1, 2, 2, 3], 2), [1, 2, 2, 3].lastIndexOf(2));
  assert.strictEqual(lastindexof('hello world', 'l'), 9);
  assert.throws(() => lastindexof({lastindexof: v => v + 1}, 1));
});

test('replace replaces substrings', () => {
  assert.strictEqual(replace('hello world', /hello/, 'goodbye'), 'goodbye world');
  assert.throws(() => replace('evil', /.*/,  d => d));
});

test('reverse reverses an array', () => {
  assert.deepStrictEqual(reverse([1, 2, 3]), [1, 2, 3].reverse());
  assert.throws(() => reverse({reverse: v => v + 1}));
});

test('slice selects a subsequence', () => {
  assert.deepStrictEqual(slice([1, 2, 3], 1), [1, 2, 3].slice(1));
  assert.deepStrictEqual(slice([1, 2, 3], -1), [1, 2, 3].slice(-1));
  assert.deepStrictEqual(slice([1, 2, 3], 1, -1), [1, 2, 3].slice(1, -1));
  assert.strictEqual(slice('123', 1), '123'.slice(1));
  assert.strictEqual(slice('123', -1), '123'.slice(-1));
  assert.strictEqual(slice('123', 0, 1), '123'.slice(0, 1));
  assert.throws(() => slice({slice: v => v + 1}, 1));
});

test('join combines elements into a string', () => {
  assert.deepStrictEqual(join([1, 2, 3]), [1, 2, 3].join());
  assert.deepStrictEqual(join([1, 2, 3], ', '), [1, 2, 3].join(', '));
  assert.throws(() => join({join: v => v + 1}, 1));
});

test('sort handles strings, numbers, dates, and missing data in ascending order', () => {
  assert.deepStrictEqual(sort([3, 1, 2]), [1, 2, 3]);
  assert.deepStrictEqual(sort(['c', 'a', 'b']), ['a', 'b', 'c']);
  assert.deepStrictEqual(sort([2, null, 1]), [null, 1, 2]);
  assert.deepStrictEqual(sort([2, undefined, 1]), [1, 2, undefined]);
  assert.deepStrictEqual(sort([1, NaN, 2]), [NaN, 1, 2]);
  assert.deepStrictEqual(sort([new Date('2019-01-01'), new Date('2018-01-01')]), [new Date('2018-01-01'), new Date('2019-01-01')]);
});
