import assert from 'node:assert/strict';
import { test } from 'node:test';
import {extend, field, truthy} from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect, quantile as Quantile } from '../index.js';

test('Quantile transform calculates empirical quantiles', () => {
  var data = [9, 8, 7, 1, 2, 3, 6, 5, 4].map(_ => ({v: _})),
      prob = [0.25, 0.50, 0.75];

  var v = field('v'),
      df = new Dataflow(),
      c = df.add(Collect),
      q = df.add(Quantile, {field: v, probs: prob, pulse:c}),
      p;

  // test initial insert
  df.pulse(c, changeset().insert(data)).run();
  p = q.pulse;
  assert.strictEqual(p.add.length, 3);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 0);
  assert.deepStrictEqual(extend({}, p.add[0]), {prob: 0.25, value: 3});
  assert.deepStrictEqual(extend({}, p.add[1]), {prob: 0.50, value: 5});
  assert.deepStrictEqual(extend({}, p.add[2]), {prob: 0.75, value: 7});

  // test removal
  df.pulse(c, changeset().remove(t => t.v < 2 || t.v > 8)).run();
  p = q.pulse;
  assert.strictEqual(p.add.length, 3);
  assert.strictEqual(p.rem.length, 3);
  assert.strictEqual(p.mod.length, 0);
  assert.deepStrictEqual(extend({}, p.add[0]), {prob: 0.25, value: 3.5});
  assert.deepStrictEqual(extend({}, p.add[1]), {prob: 0.50, value: 5.0});
  assert.deepStrictEqual(extend({}, p.add[2]), {prob: 0.75, value: 6.5});

  // test tuple modification
  df.pulse(c, changeset()
    .modify(truthy, 'v', t => t.v + 1))
    .run();
  p = q.pulse;
  assert.strictEqual(p.add.length, 3);
  assert.strictEqual(p.rem.length, 3);
  assert.strictEqual(p.mod.length, 0);
  assert.deepStrictEqual(extend({}, p.add[0]), {prob: 0.25, value: 4.5});
  assert.deepStrictEqual(extend({}, p.add[1]), {prob: 0.50, value: 6.0});
  assert.deepStrictEqual(extend({}, p.add[2]), {prob: 0.75, value: 7.5});
});
