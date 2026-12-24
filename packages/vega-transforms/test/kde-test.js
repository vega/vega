import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, kde as KDE} from '../index.js';

test('KDE computes kernel density estimates', () => {
  const data = [
    {k:'a', v:1}, {k:'a', v:2}, {k:'a', v:2}, {k:'a', v:3},
    {k:'b', v:1}, {k:'b', v:1}, {k:'b', v:2}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {
        groupby: [key],
        cumulative: true,
        steps: 10,
        field: val,
        pulse: col
      }),
      out = df.add(Collect, {pulse: kde});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d.length, 22);
  assert.strictEqual(d[10].k, 'a');
  assert.strictEqual(d[10].value, 3);
  assert.ok(d[10].density > 0.8);
  assert.strictEqual(d[21].k, 'b');
  assert.strictEqual(d[21].value, 2);
  assert.ok(d[21].density > 0.8);
});

test('KDE computes estimates with shared configurations', () => {
  const data = [
    {k:'a', v:1}, {k:'a', v:2}, {k:'a', v:2}, {k:'a', v:3},
    {k:'b', v:1}, {k:'b', v:1}, {k:'b', v:2}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {
        groupby: [key],
        resolve: 'shared',
        maxsteps: 10,
        field: val,
        pulse: col
      }),
      out = df.add(Collect, {pulse: kde});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d.length, 22);
  for (let i=0; i<11; ++i) {
    assert.strictEqual(d[i].value, d[i+11].value);
  }
});

test('KDE computes unnormalized kernel density estimates', () => {
  const data = [
    {k:'a', v:1}, {k:'a', v:2}, {k:'a', v:2}, {k:'a', v:3},
    {k:'b', v:1}, {k:'b', v:1}, {k:'b', v:2}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {
        groupby: [key],
        cumulative: true,
        counts: true,
        steps: 10,
        field: val,
        pulse: col
      }),
      out = df.add(Collect, {pulse: kde});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d.length, 22);
  assert.strictEqual(d[10].k, 'a');
  assert.strictEqual(d[10].value, 3);
  assert.ok(d[10].density > 4 * 0.8);
  assert.strictEqual(d[21].k, 'b');
  assert.strictEqual(d[21].value, 2);
  assert.ok(d[21].density > 3 * 0.8);
});

test('KDE keeps its output as the pulse source when nothing changes', () => {
  const data = [{v:1}, {v:2}, {v:2}, {v:3}];

  var df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {steps: 10, field: field('v'), pulse: col});

  df.pulse(col, changeset().insert(data)).run();
  const n = kde.value.length;
  df.pulse(col, changeset()).run();
  assert.strictEqual(kde.pulse.source, kde.value);
  assert.strictEqual(kde.pulse.source.length, n);
});
