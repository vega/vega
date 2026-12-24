import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, impute as Impute} from '../index.js';

test('Impute imputes missing tuples', () => {
  const data = [
    {'x': 0, 'y': 28, 'c':0},
    {'x': 0, 'y': 55, 'c':1},
    {'x': 1, 'y': 43, 'c':0}
  ];

  var x = field('x'),
      y = field('y'),
      c = field('c'),
      df = new Dataflow(),
      m  = df.add('value'),
      co = df.add(Collect),
      im = df.add(Impute, {
        field: y,
        method: m,
        value: -1,
        groupby: [c],
        key: x,
        pulse: co
      });

  df.pulse(co, changeset().insert(data)).run();

  let p = im.pulse;
  assert.strictEqual(p.add.length, 4);
  assert.strictEqual(p.add[3].c, 1);
  assert.strictEqual(p.add[3].x, 1);
  assert.strictEqual(p.add[3].y, -1);

  ['min', 'max', 'mean', 'median'].forEach(method => {
    df.update(m, method).run();
    p = im.pulse;
    assert.strictEqual(p.rem.length, 1);
    assert.strictEqual(p.add.length, 1);
    assert.strictEqual(p.add[0].c, 1);
    assert.strictEqual(p.add[0].x, 1);
    assert.strictEqual(p.add[0].y, 55);
  });
});

test('Impute imputes missing tuples for provided domain', () => {
  const data = [
    {c: 0, x: 0, y: 28},
    {c: 1, x: 0, y: 55},
    {c: 0, x: 1, y: 43},
    {c: 0, x: 2, y: -1},
    {c: 0, x: 3, y: -1},
    {c: 1, x: 2, y: -1},
    {c: 1, x: 3, y: -1},
    {c: 1, x: 1, y: -1}
  ];

  var x = field('x'),
      y = field('y'),
      c = field('c'),
      df = new Dataflow(),
      m  = df.add('value'),
      co = df.add(Collect),
      im = df.add(Impute, {
        field: y,
        method: m,
        value: -1,
        groupby: [c],
        key: x,
        keyvals: [2, 3],
        pulse: co
      });

  df.pulse(co, changeset().insert(data.slice(0, 3))).run();

  const p = im.pulse;
  assert.strictEqual(p.add.length, 8);
  for (let i=0; i<data.length; ++i) {
    assert.strictEqual(p.add[i].c, data[i].c);
    assert.strictEqual(p.add[i].x, data[i].x);
    assert.strictEqual(p.add[i].y, data[i].y);
  }
});

test('Impute imputes missing tuples without groupby', () => {
  const data = [
    {x: 0, y: 28},
    {x: 1, y: 43},
    {x: 2, y: -1},
    {x: 3, y: -1}
  ];

  var x = field('x'),
      y = field('y'),
      df = new Dataflow(),
      m  = df.add('value'),
      co = df.add(Collect),
      im = df.add(Impute, {
        field: y,
        method: m,
        value: -1,
        key: x,
        keyvals: [2, 3],
        pulse: co
      });

  df.pulse(co, changeset().insert(data.slice(0, 2))).run();

  const p = im.pulse;
  assert.strictEqual(p.add.length, 4);
  for (let i=0; i<data.length; ++i) {
    assert.strictEqual(p.add[i].c, data[i].c);
    assert.strictEqual(p.add[i].x, data[i].x);
    assert.strictEqual(p.add[i].y, data[i].y);
  }
});
