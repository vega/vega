import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import { Dataflow } from 'vega-dataflow';
import {sequence as Sequence} from '../index.js';

test('Sequence generates sequences', () => {
  var df = new Dataflow(),
      start = df.add(0),
      stop = df.add(11),
      step = df.add(null),
      as = df.add(null),
      s = df.add(Sequence, {start:start, stop:stop, step:step, as:as}),
      seq_step1 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      seq_step2 = [0, 2, 4, 6, 8, 10];

  // -- initial run
  df.run();
  assert.strictEqual(s.value.length, 11);
  assert.deepStrictEqual(s.value.map(field('data')), seq_step1);
  assert.deepStrictEqual(s.pulse.add.map(field('data')), seq_step1);
  assert.deepStrictEqual(s.pulse.rem, []);

  // -- set step size
  df.update(step, 2).run();
  assert.strictEqual(s.value.length, 6);
  assert.deepStrictEqual(s.value.map(field('data')), seq_step2);
  assert.deepStrictEqual(s.pulse.add.map(field('data')), seq_step2);
  assert.deepStrictEqual(s.pulse.rem.map(field('data')), seq_step1);

  // -- set output field name
  df.update(as, 'foo').run();
  assert.strictEqual(s.value.length, 6);
  assert.deepStrictEqual(s.value.map(field('foo')), seq_step2);
  assert.deepStrictEqual(s.pulse.add.map(field('foo')), seq_step2);
  assert.deepStrictEqual(s.pulse.rem.map(field('data')), seq_step2);
});
