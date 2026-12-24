import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Dataflow} from 'vega-dataflow';
import {Bounds} from 'vega-scenegraph';
import {collect as Collect} from 'vega-transforms';
import {overlap as Overlap} from '../index.js';

function items() {
  const mark = {bounds: new Bounds(0, 0, 20, 10)};
  return [
    {opacity: 1, mark: mark, bounds: new Bounds().set( 0, 0,  3, 10)},
    {opacity: 1, mark: mark, bounds: new Bounds().set( 5, 0, 20, 10)},
    {opacity: 1, mark: mark, bounds: new Bounds().set(10, 0, 18, 10)}
  ];
}

function toObject(value) {
  return JSON.parse(JSON.stringify(value));
}

test('Overlap removes overlapping items (parity)', () => {
  var data = items(),
      df = new Dataflow(),
      co = df.add(Collect),
      ov = df.add(Overlap, {method: 'parity', pulse: co});

  df.pulse(co, df.changeset().insert(data)).run();

  // overlap sets proper opacity values
  assert.strictEqual(ov.pulse.add.length, 3);
  assert.strictEqual(data[0].opacity, 1);
  assert.strictEqual(data[1].opacity, 0);
  assert.strictEqual(data[2].opacity, 1);

  // overlap updates mark bounds
  assert.deepStrictEqual(
    toObject(data[0].mark.bounds),
    {x1: 0, y1: 0, x2: 18, y2: 10}
  );
});

test('Overlap removes overlapping items (greedy)', () => {
  var data = items(),
      df = new Dataflow(),
      co = df.add(Collect),
      ov = df.add(Overlap, {method: 'greedy', pulse: co});

  // add extra item to test greedy strategy
  data.push({
    opacity: 1,
    mark: data[0].mark,
    bounds: new Bounds().set(30, 0, 35, 10)
  });

  df.pulse(co, df.changeset().insert(data)).run();

  // overlap sets proper opacity values
  assert.strictEqual(ov.pulse.add.length, 4);
  assert.strictEqual(data[0].opacity, 1);
  assert.strictEqual(data[1].opacity, 1);
  assert.strictEqual(data[2].opacity, 0);
  assert.strictEqual(data[3].opacity, 1);

  // overlap updates mark bounds
  assert.deepStrictEqual(
    toObject(data[0].mark.bounds),
    {x1: 0, y1: 0, x2: 35, y2: 10}
  );
});
