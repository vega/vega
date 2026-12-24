import assert from 'node:assert/strict';
import { test } from 'node:test';
import {accessorFields, accessorName} from 'vega-util';
import {Dataflow} from 'vega-dataflow';
import {field as Field} from '../index.js';

test('Field generates field accessors', () => {
  var df = new Dataflow(),
      n = df.add('foo'),
      a = df.add(null),
      f = df.add(Field, {name:n, as:a});

  df.run();
  assert.strictEqual(typeof f.value, 'function');
  assert.strictEqual(accessorName(f.value), 'foo');
  assert.deepStrictEqual(accessorFields(f.value), ['foo']);

  df.update(n, 'bar').run();
  assert.strictEqual(typeof f.value, 'function');
  assert.strictEqual(accessorName(f.value), 'bar');
  assert.deepStrictEqual(accessorFields(f.value), ['bar']);

  df.update(a, 'baz').run();
  assert.strictEqual(typeof f.value, 'function');
  assert.strictEqual(accessorName(f.value), 'baz');
  assert.deepStrictEqual(accessorFields(f.value), ['bar']);

  df.update(n, ['foo', 'bar']).run();
  assert.strictEqual(Array.isArray(f.value), true);
  assert.deepStrictEqual(f.value.map(accessorName), ['foo', 'bar']);
  assert.deepStrictEqual(
    f.value.map(accessorFields),
    [['foo'], ['bar']]);
});
