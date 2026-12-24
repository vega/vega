import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field, isFunction} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {bin as Bin, collect as Collect} from '../index.js';
const TOLERANCE = 2e-14;

test('Bin discretizes values', () => {
  var df = new Dataflow(),
      extent = df.add([0, 10]),
      step = df.add(10 / 20),
      bin = df.add(Bin, {
        field:  field('v'),
        extent: extent,
        step:   step,
        nice:   false
      });

  // stress test floating point math
  const extents = [
    [0, 1e-50],
    [0, 0.1],
    [0, 0.5],
    [0.5, 1],
    [0, 1],
    [1, 5],
    [0, 10],
    [0, 20]
  ];

  const divs = [5, 10, 20, 40];

  extents.forEach(e => {
    divs.forEach(d => {
      df.update(extent, e)
        .update(step, (e[1] - e[0]) / d)
        .run();
      testBin(bin.value, extent.value, step.value);
    });
  });
});

function testBin(b, extent, step) {
  assert.ok(isFunction(b));
  assert.strictEqual(b.start, extent[0]);
  assert.strictEqual(b.stop, extent[1]);
  assert.strictEqual(b.step, step);

  var lo = extent[0],
      hi = extent[1],
      f = _ => lo + step * _,
      steps = Math.round((hi - lo) / step),
      i, z;

  for (i=0; i<steps; ++i) {
    z = f(i);
    assert.strictEqual(b({v: z}), z);
    assert.strictEqual(b({v: f(i + 0.5)}), z);
    assert.strictEqual(b({v: f(i + (1 - TOLERANCE))}), z);
  }

  // test bins that precede extent
  assert.strictEqual(b({v: f(-1)}), -Infinity);

  // test very last, inclusive bin
  assert.strictEqual(b({v: f(steps)}), f(steps - 1));

  // test bins that exceed extent
  assert.strictEqual(b({v: f(steps+1)}), Infinity);
}

test('Bin handles tail aggregation for last bin', () => {
  var df = new Dataflow(),
      bin = df.add(Bin, {
        field:   field('v'),
        extent:  [0, 29],
        maxbins: 10,
        nice:    false
      });

  df.run();
  testBin(bin.value, [0, 30], 5);

  // inspired by vega/vega#2181
  assert.strictEqual(bin.value({v:28}), 25);
  assert.strictEqual(bin.value({v:29}), 25);
  assert.strictEqual(bin.value({v:30}), 25);
  assert.strictEqual(bin.value({v:31}), Infinity);
});

test('Bin keeps the extent maximum in the last bin', () => {
  // stop = start + n * step can land a few ulps below extent[1]
  [
    {extent: [-0.0099, -0.0065], maxbins: 10, last: -0.007},
    {extent: [-0.0099, 0.001], maxbins: 20, last: 0},
    // far from zero: an error bound scaled by step alone is too small here
    {extent: [-999.9998, -999.9988], maxbins: 10, last: -999.999}
  ].forEach(({extent, maxbins, last}) => {
    var df = new Dataflow(),
        bin = df.add(Bin, {field: field('v'), extent, maxbins});

    df.run();
    assert.ok(Math.abs(bin.value({v: extent[1]}) - last) < TOLERANCE);
    assert.strictEqual(bin.value({v: extent[1] + bin.value.step}), Infinity);
  });
});

test('Bin supports point output', () => {
  const data = [{v: 5.5}];

  var df = new Dataflow(),
      c = df.add(Collect),
      b = df.add(Bin, {
        field:    field('v'),
        interval: false,
        extent:   [0, 10],
        step:     1,
        nice:     false,
        pulse:    c
      });

  df.pulse(c, changeset().insert(data)).run();
  assert.strictEqual(b.pulse.rem.length, 0);
  assert.strictEqual(b.pulse.add.length, 1);
  assert.strictEqual(b.pulse.mod.length, 0);
  assert.strictEqual(b.pulse.add[0].bin0, 5);
  assert.strictEqual(b.pulse.add[0].bin1, undefined);
  assert.strictEqual(b.pulse.fields.bin0, true);
  assert.strictEqual(b.pulse.fields.bin1, undefined);
});

test('Bin ignores invalid values', () => {
  var df = new Dataflow(),
      extent = df.add([0, 10]),
      step = df.add(10 / 20),
      bin = df.add(Bin, {
        field:  field('v'),
        extent: extent,
        step:   step,
        nice:   false
      });

  df.run();

  assert.strictEqual(bin.value({v: 0}), 0);
  assert.strictEqual(bin.value({v: null}), null);
  assert.strictEqual(bin.value({v: undefined}), null);
  assert.strictEqual(bin.value({v: NaN}), NaN);
  assert.strictEqual(bin.value({v: ''}), null);
});
