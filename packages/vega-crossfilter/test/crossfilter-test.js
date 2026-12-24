import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {crossfilter as CrossFilter, resolvefilter as ResolveFilter} from '../index.js';
import {collect as Collect} from 'vega-transforms';

test('Crossfilter filters tuples', () => {
  const data = [
    {a: 1, b: 1, c:0}, {a: 2, b: 2, c:1},
    {a: 4, b: 4, c:2}, {a: 3, b: 3, c:3}
  ];

  var a = field('a'),
      b = field('b'),
      df = new Dataflow(),
      r1 = df.add([0, 5]),
      r2 = df.add([0, 5]),
      c0 = df.add(Collect),
      cf = df.add(CrossFilter, {fields:[a,b], query:[r1,r2], pulse:c0}),
      f1 = df.add(ResolveFilter, {ignore:2, filter:cf, pulse:cf}),
      o1 = df.add(Collect, {pulse: f1}),
      f2 = df.add(ResolveFilter, {ignore:1, filter:cf, pulse:cf}),
      o2 = df.add(Collect, {pulse: f2}),
      fn = df.add(ResolveFilter, {ignore:0, filter:cf, pulse:cf}),
      on = df.add(Collect, {pulse: fn});

  // -- add data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(o1.value.length, 4);
  assert.strictEqual(o2.value.length, 4);
  assert.strictEqual(on.value.length, 4);

  // -- update single query
  df.update(r2, [1,3]).run();
  assert.strictEqual(o1.value.length, 4);
  assert.strictEqual(o2.value.length, 2);
  assert.strictEqual(on.value.length, 2);

  // -- update multiple queries
  df.update(r1, [1,4])
    .update(r2, [3,5])
    .run();
  assert.strictEqual(o1.value.length, 3);
  assert.strictEqual(o2.value.length, 2);
  assert.strictEqual(on.value.length, 1);

  // -- remove data
  df.pulse(c0, changeset().remove(data.slice(0, 2))).run();
  assert.strictEqual(o1.value.length, 1);
  assert.strictEqual(o2.value.length, 2);
  assert.strictEqual(on.value.length, 1);

  // -- remove more data
  df.pulse(c0, changeset().remove(data.slice(-2))).run();
  assert.strictEqual(o1.value.length, 0);
  assert.strictEqual(o2.value.length, 0);
  assert.strictEqual(on.value.length, 0);

  // -- add data back
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(o1.value.length, 3);
  assert.strictEqual(o2.value.length, 2);
  assert.strictEqual(on.value.length, 1);

  // -- modify non-indexed values
  df.pulse(c0, changeset()
    .modify(data[0], 'c', 5)
    .modify(data[3], 'c', 5)).run();
  assert.strictEqual(o1.value.length, 3);
  assert.strictEqual(o2.value.length, 2);
  assert.strictEqual(on.value.length, 1);
  assert.strictEqual(o1.pulse.materialize().mod.length, 2);
  assert.strictEqual(o2.pulse.materialize().mod.length, 1);
  assert.strictEqual(on.pulse.materialize().mod.length, 1);
});

test('Crossfilter range is half-open [min, max)', () => {
  const data = [{x: 1}, {x: 2}, {x: 3}, {x: 4}, {x: 5}];

  var df = new Dataflow(),
      range = df.add([2, 4]),
      c0 = df.add(Collect),
      cf = df.add(CrossFilter, {fields:[field('x')], query:[range], pulse:c0}),
      out = df.add(Collect, {pulse: df.add(ResolveFilter, {ignore:0, filter:cf, pulse:cf})});

  // -- range [2, 4) includes min=2, excludes max=4
  df.pulse(c0, changeset().insert(data)).run();
  assert.deepStrictEqual(out.value.map(d => d.x).sort(), [2, 3]);
});

test('Crossfilter consolidates after remove', () => {
  const data = [
    {a: 1, b: 1, c:0}, {a: 2, b: 2, c:1},
    {a: 4, b: 4, c:2}, {a: 3, b: 3, c:3}
  ];

  var a = field('a'),
      b = field('b'),
      df = new Dataflow(),
      r1 = df.add([0, 4]),
      r2 = df.add([0, 4]),
      c0 = df.add(Collect),
      cf = df.add(CrossFilter, {fields:[a,b], query:[r1,r2], pulse:c0});

  // -- add data
  df.pulse(c0, changeset().insert(data)).run();

  // -- remove data
  df.pulse(c0, changeset().remove(data.slice(0, 2))).run();

  // crossfilter consolidates after removal
  // this happens *after* propagation completes

  // were dimensions appropriately remapped?
  cf._dims.map(dim => {
    assert.strictEqual(dim.size(), 2);

    const idx = dim.index();
    assert.strictEqual(idx[0], 1);
    assert.strictEqual(idx[1], 0);
  });

  // was the filter state appropriately updated?
  var d = cf.value.data(),
      curr = cf.value.curr();
  assert.strictEqual(cf.value.size(), 2);
  assert.strictEqual(d[0], data[2]);
  assert.strictEqual(d[1], data[3]);
  assert.strictEqual(curr[0], (1 << 2) - 1); // first filter should fail all
  assert.strictEqual(curr[1], 0); // second filter should pass all
});

test('Crossfilter excludes null values without hiding in-range rows', () => {
  const data = [
    {day: 0, temp: -6}, {day: 1, temp: 4}, {day: 2, temp: null},
    {day: 3, temp: -2}, {day: 4, temp: 9}, {day: 5, temp: null},
    {day: 6, temp: 12}, {day: 7, temp: -9}, {day: 8, temp: 7}
  ];

  const f = field('temp'),
        df = new Dataflow(),
        q = df.add([-10, 16]),
        c0 = df.add(Collect),
        cf = df.add(CrossFilter, {fields: [f], query: [q], pulse: c0}),
        rf = df.add(ResolveFilter, {ignore: 0, filter: cf, pulse: cf}),
        out = df.add(Collect, {pulse: rf});

  df.pulse(c0, changeset().insert(data)).run();

  assert.deepStrictEqual(out.value.map(d => d.temp), [-6, 4, -2, 9, 12, -9, 7]);
});
