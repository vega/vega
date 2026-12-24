import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('key creates a key accessor', () => {
  var _ = {a:1, b:2, c:3, d:{0:5, e:4}}, k;

  k = vega.key();
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), []);
  assert.strictEqual(k(_), '');

  k = vega.key('a');
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['a']);
  assert.strictEqual(k(_), '1');

  k = vega.key(['a']);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['a']);
  assert.strictEqual(k(_), '1');

  k = vega.key(['a', 'b', 'c']);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['a', 'b', 'c']);
  assert.strictEqual(k(_), '1|2|3');

  k = vega.key(['a', 'c', 'd.e']);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['a', 'c', 'd.e']);
  assert.strictEqual(k(_), '1|3|4');

  k = vega.key(['a', 'c', 'd["e"]', 'd[0]']);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['a', 'c', 'd["e"]', 'd[0]']);
  assert.strictEqual(k(_), '1|3|4|5');
});

test('key respects the "flat" argument', () => {
  var _ = {'d.e': 1, 'd[e]': 2, d:{0:5, e:4}}, k;

  k = vega.key('d.e', false);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['d.e']);
  assert.strictEqual(k(_), '4');

  k = vega.key('d.e', true);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['d.e']);
  assert.strictEqual(k(_), '1');

  k = vega.key('d\\.e', true);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['d.e']);
  assert.strictEqual(k(_), '1');

  k = vega.key('d\\[e\\]', true);
  assert.strictEqual(typeof k, 'function');
  assert.strictEqual(vega.accessorName(k), 'key');
  assert.deepStrictEqual(vega.accessorFields(k), ['d[e]']);
  assert.strictEqual(k(_), '2');
});
