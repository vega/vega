import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect } from 'vega-transforms';
import { regression as Regression } from '../index.js';

test('Regression fits constant regression model', () => {
  const data = [
    {k: 'a', u: 2, v: 2}, {k: 'a', u: 1, v: 1},
    {k: 'b', u: 3, v: 2}, {k: 'b', u: 2, v: 1}
  ];

  var k = field('k'),
      u = field('u'),
      v = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      reg = df.add(Regression, {
        method: 'constant',
        groupby: [k],
        x: u,
        y: v,
        pulse: col
      }),
      out = df.add(Collect, {pulse: reg});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d.length, 4);

  assert.strictEqual(d[0].k, 'a');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 1.5);

  assert.strictEqual(d[1].k, 'a');
  assert.strictEqual(d[1].u, 2);
  assert.strictEqual(d[1].v, 1.5);

  assert.strictEqual(d[2].k, 'b');
  assert.strictEqual(d[2].u, 2);
  assert.strictEqual(d[2].v, 1.5);

  assert.strictEqual(d[3].k, 'b');
  assert.strictEqual(d[3].u, 3);
  assert.strictEqual(d[3].v, 1.5);
});

test('Regression fits linear regression model', () => {
  const data = [
    {k: 'a', u: 2, v: 2}, {k: 'a', u: 1, v: 1},
    {k: 'b', u: 3, v: 2}, {k: 'b', u: 2, v: 1}
  ];

  var k = field('k'),
      u = field('u'),
      v = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      reg = df.add(Regression, {
        method: 'linear',
        groupby: [k],
        x: u,
        y: v,
        pulse: col
      }),
      out = df.add(Collect, {pulse: reg});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d.length, 4);

  assert.strictEqual(d[0].k, 'a');
  assert.strictEqual(d[0].u, 1);
  assert.strictEqual(d[0].v, 1);

  assert.strictEqual(d[1].k, 'a');
  assert.strictEqual(d[1].u, 2);
  assert.strictEqual(d[1].v, 2);

  assert.strictEqual(d[2].k, 'b');
  assert.strictEqual(d[2].u, 2);
  assert.strictEqual(d[2].v, 1);

  assert.strictEqual(d[3].k, 'b');
  assert.strictEqual(d[3].u, 3);
  assert.strictEqual(d[3].v, 2);
});

test('Regression fits quadratic regression model', () => {
  var data = [0, 1, 2, 3].map(x => ({x: x, y: 1 + x*x})),
      x = field('x'),
      y = field('y'),
      df = new Dataflow(),
      col = df.add(Collect),
      reg = df.add(Regression, {method: 'quad', x: x, y: y, pulse: col}),
      out = df.add(Collect, {pulse: reg});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d[0].x, 0);
  assert.strictEqual(d[0].y, 1);
  assert.strictEqual(d[d.length-1].x, 3);
  assert.strictEqual(d[d.length-1].y, 10);
});

test('Regression outputs model parameters', () => {
  var data = [0, 1, 2, 3].map(x => ({x: x, y: 1 + x*x})),
      x = field('x'),
      y = field('y'),
      df = new Dataflow(),
      col = df.add(Collect),
      reg = df.add(Regression, {method: 'quad', params: true, x: x, y: y, pulse: col}),
      out = df.add(Collect, {pulse: reg});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  assert.strictEqual(d.length, 1);
  assert.deepStrictEqual(d[0].coef, [1, 0, 1]);
  assert.strictEqual(d[0].rSquared, 1);
});

test('Regression keeps its output as the pulse source when nothing changes', () => {
  var data = [0, 1, 2, 3].map(x => ({x: x, y: 1 + x*x})),
      df = new Dataflow(),
      col = df.add(Collect),
      reg = df.add(Regression, {method: 'quad', x: field('x'), y: field('y'), pulse: col});

  df.pulse(col, changeset().insert(data)).run();
  const n = reg.value.length;
  df.pulse(col, changeset()).run();
  assert.strictEqual(reg.pulse.source, reg.value);
  assert.strictEqual(reg.pulse.source.length, n);
});
