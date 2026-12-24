import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dataflow } from 'vega-dataflow';
import { compare as Compare } from '../index.js';

test('Compare generates comparator functions', () => {
  var df = new Dataflow(),
      c = df.add('foo'),
      o = df.add('ascending'),
      f = df.add(Compare, {fields:c, orders:o});

  df.run();
  assert.strictEqual(typeof f.value, 'function');
  assert.deepStrictEqual(f.value.fields, ['foo']);

  df.update(o, 'descending').run();
  assert.strictEqual(typeof f.value, 'function');
  assert.deepStrictEqual(f.value.fields, ['foo']);

  df.update(c, 'bar').run();
  assert.strictEqual(typeof f.value, 'function');
  assert.deepStrictEqual(f.value.fields, ['bar']);

  df.update(c, ['foo', 'bar'])
    .update(o, ['descending', 'descending'])
    .run();
  assert.strictEqual(typeof f.value, 'function');
  assert.deepStrictEqual(f.value.fields, ['foo', 'bar']);

  df.update(c, null).update(o, null).run();
  assert.strictEqual(f.value, null);
});
