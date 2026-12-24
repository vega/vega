import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, pivot as Pivot} from '../index.js';

test('Pivot pivots values', () => {
  const data = [
    {a:'A', b:'u', c:1},
    {a:'A', b:'v', c:2},
    {a:'B', b:'u', c:3},
    {a:'B', b:'v', c:4},
    {a:'C', b:'u', c:5},
    {a:'C', b:'v', c:6}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, value: c, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 3);
  assert.strictEqual(d[0].a, 'A');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 2);
  assert.strictEqual(d[1].a, 'B');
  assert.strictEqual(d[1].u, 3);
  assert.strictEqual(d[1].v, 4);
  assert.strictEqual(d[2].a, 'C');
  assert.strictEqual(d[2].u, 5);
  assert.strictEqual(d[2].v, 6);

  // -- process mods
  df.pulse(c0, changeset().modify(data[1], 'c', 9)).run();
  d = out.value;
  assert.strictEqual(d[0].a, 'A');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 9);

  // -- process block rems
  df.pulse(c0, changeset().remove(data.slice(4))).run();
  d = out.value;
  assert.strictEqual(d.length, 2);
  assert.strictEqual(d[0].a, 'A');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 9);
  assert.strictEqual(d[1].a, 'B');
  assert.strictEqual(d[1].u, 3);
  assert.strictEqual(d[1].v, 4);

  // -- process partial rems
  df.pulse(c0, changeset().remove([data[0], data[3]])).run();
  d = out.value;
  assert.strictEqual(d.length, 2);
  assert.strictEqual(d[0].a, 'A');
  assert.strictEqual(d[0].u, undefined);
  assert.strictEqual(d[0].v, 9);
  assert.strictEqual(d[1].a, 'B');
  assert.strictEqual(d[1].u, 3);
  assert.strictEqual(d[1].v, undefined);
});

test('Pivot pivots values within limit', () => {
  const data = [
    {a:'A', b:'u', c:1},
    {a:'A', b:'v', c:2},
    {a:'A', b:'w', c:3},
    {a:'B', b:'u', c:4},
    {a:'B', b:'v', c:5},
    {a:'B', b:'w', c:6}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, value: c, limit: 2, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 2);
  assert.strictEqual(Object.keys(d[0]).length, 3);
  assert.strictEqual(d[0].a, 'A');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 2);
  assert.strictEqual(d[0].w, undefined);
  assert.strictEqual(Object.keys(d[1]).length, 3);
  assert.strictEqual(d[1].a, 'B');
  assert.strictEqual(d[1].u, 4);
  assert.strictEqual(d[1].v, 5);
  assert.strictEqual(d[1].w, undefined);
});

test('Pivot handles count aggregate', () => {
  const data = [
    {a:'A', b:'u', c:1},
    {a:'A', b:'v', c:null},
    {a:'B', b:'v', c:4},
    {a:'C', b:'u', c:undefined}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, op: 'count', value: c, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 3);
  assert.strictEqual(d[0].a, 'A');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 1);
  assert.strictEqual(d[1].a, 'B');
  assert.strictEqual(d[1].u, 0);
  assert.strictEqual(d[1].v, 1);
  assert.strictEqual(d[2].a, 'C');
  assert.strictEqual(d[2].u, 1);
  assert.strictEqual(d[2].v, 0);
});
