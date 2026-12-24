import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect } from 'vega-transforms';
import { loess as Loess } from '../index.js';

test('Loess handles repeated x-values', () => {
    const data = [
      {k: 'a', u: 1, v: 1}, {k: 'a', u: 2, v: 2}, {k: 'a', u: 3, v: 5},
      {k: 'b', u: 1, v: 3}, {k: 'b', u: 2, v: 6}, {k: 'b', u: 3, v: 7}
    ];

    var u = field('u'),
        v = field('v'),
        df = new Dataflow(),
        col = df.add(Collect),
        reg = df.add(Loess, {x: u, y: v, bandwidth: 1, pulse: col}),
        out = df.add(Collect, {pulse: reg});

    // -- test adds
    df.pulse(col, changeset().insert(data)).run();
    const d = out.value;
    assert.strictEqual(d.length, 3);
    assert.strictEqual(d[0].u, 1);
    assert.strictEqual(d[1].u, 2);
    assert.strictEqual(d[2].u, 3);
    assert.strictEqual(d[0].v.toFixed(10), (2).toFixed(10));
    assert.strictEqual(d[1].v.toFixed(10), (4).toFixed(10));
    assert.strictEqual(d[2].v.toFixed(10), (6).toFixed(10));
  });

test('Loess adapts bandwidth when too small', () => {
  const data = [
    {k: 'a', u: 1, v: 1}, {k: 'a', u: 2, v: 2}, {k: 'a', u: 3, v: 5},
    {k: 'b', u: 1, v: 2}, {k: 'b', u: 2, v: 5}, {k: 'b', u: 3, v: 6}
  ];

  var k = field('k'),
      u = field('u'),
      v = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      reg = df.add(Loess, {
        groupby: [k],
        x: u,
        y: v,
        bandwidth: 0,
        pulse: col
      }),
      out = df.add(Collect, {pulse: reg});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;

  const a = d.filter(_ => _.k === 'a');
  assert.strictEqual(a.length, 3);
  assert.strictEqual(a[0].u, 1);
  assert.strictEqual(a[0].v, 1);
  assert.strictEqual(a[1].u, 2);
  assert.strictEqual(a[1].v, 2);
  assert.strictEqual(a[2].u, 3);
  assert.strictEqual(a[2].v, 5);

  const b = d.filter(_ => _.k === 'b');
  assert.strictEqual(b.length, 3);
  assert.strictEqual(b[0].u, 1);
  assert.strictEqual(b[0].v, 2);
  assert.strictEqual(b[1].u, 2);
  assert.strictEqual(b[1].v, 5);
  assert.strictEqual(b[2].u, 3);
  assert.strictEqual(b[2].v, 6);
});

test('Loess keeps its output as the pulse source when nothing changes', () => {
    const data = [{u: 1, v: 1}, {u: 2, v: 2}, {u: 3, v: 5}];

    var df = new Dataflow(),
        col = df.add(Collect),
        reg = df.add(Loess, {x: field('u'), y: field('v'), bandwidth: 1, pulse: col});

    df.pulse(col, changeset().insert(data)).run();
    const n = reg.value.length;
    df.pulse(col, changeset()).run();
    assert.strictEqual(reg.pulse.source, reg.value);
    assert.strictEqual(reg.pulse.source.length, n);
});
