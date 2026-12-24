import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accessor, accessorFields, accessorName } from 'vega-util';
import { Dataflow } from 'vega-dataflow';
import { expression as Expr } from '../index.js';

test('Expression wraps expression functions', () => {
  var df = new Dataflow(),
      f = accessor(
            (d, _) => d.value + _.offset,
            ['value'], 'shift'
          ),
      o = df.add(2),
      e = df.add(Expr, {expr: f, offset: o});

  df.run();
  assert.strictEqual(typeof e.value, 'function');
  assert.strictEqual(accessorName(e.value), 'shift');
  assert.deepStrictEqual(accessorFields(e.value), ['value']);
  assert.strictEqual(e.value({value: 2}), 4);

  df.update(o, 5).run();
  assert.strictEqual(typeof e.value, 'function');
  assert.strictEqual(accessorName(e.value), 'shift');
  assert.deepStrictEqual(accessorFields(e.value), ['value']);
  assert.strictEqual(e.value({value: 2}), 7);
});
