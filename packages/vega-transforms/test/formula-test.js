import assert from 'node:assert/strict';
import { test } from 'node:test';
import {accessor, field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, formula as Formula} from '../index.js';

test('Formula extends tuples', () => {
  const data = [
    {'id': 1, 'value': 'foo'},
    {'id': 3, 'value': 'bar'},
    {'id': 5, 'value': 'baz'}
  ];

  var df = new Dataflow(),
      x  = field('x'),
      y  = field('y'),
      f0 = accessor(t => t.id * 2, ['id']),
      f1 = accessor(t => t.value[0], ['value']),
      c0 = df.add(Collect),
      fa = df.add(Formula, {expr:f0, as:'x', pulse:c0}),
      fb = df.add(Formula, {expr:f1, as:'y', pulse:fa});

  // add data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(fb.pulse.add.length, 3);
  assert.deepStrictEqual(c0.value.map(x), [2, 6, 10]);
  assert.deepStrictEqual(c0.value.map(y), ['f', 'b', 'b']);

  // modify data
  df.pulse(c0, changeset()
    .modify(data[0], 'value', 'doo')
    .modify(data[0], 'id', '2'))
    .run();
  assert.strictEqual(fb.pulse.mod.length, 1);
  assert.deepStrictEqual(c0.value.map(x), [4, 6, 10]);
  assert.deepStrictEqual(c0.value.map(y), ['d', 'b', 'b']);
});
