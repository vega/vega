import assert from 'node:assert/strict';
import { test } from 'node:test';
import {extend, field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, dotbin as DotBin} from '../index.js';

test('DotBin assigns dot plot bin positions', () => {
  const data = [
    {key: 'a', value: 1},
    {key: 'a', value: 1},
    {key: 'a', value: 2},
    {key: 'a', value: 4},
    {key: 'b', value: 3},
    {key: 'b', value: 5},
    {key: 'b', value: 5.5}
  ];

  var df = new Dataflow(),
      gb = df.add([]),
      c0 = df.add(Collect),
      db = df.add(DotBin, {
        field: field('value'),
        groupby: gb,
        step: 1.5,
        pulse: c0,
        as: 'x'
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(db.pulse.add.length, 7);
  assert.strictEqual(db.pulse.rem.length, 0);
  assert.strictEqual(db.pulse.mod.length, 0);

  let d = c0.value;
  assert.deepStrictEqual(extend({}, d[0]), {key: 'a', value: 1, x: 1.5});
  assert.deepStrictEqual(extend({}, d[1]), {key: 'a', value: 1, x: 1.5});
  assert.deepStrictEqual(extend({}, d[2]), {key: 'a', value: 2, x: 1.5});
  assert.deepStrictEqual(extend({}, d[3]), {key: 'a', value: 4, x: 3.5});
  assert.deepStrictEqual(extend({}, d[4]), {key: 'b', value: 3, x: 3.5});
  assert.deepStrictEqual(extend({}, d[5]), {key: 'b', value: 5, x: 5.25});
  assert.deepStrictEqual(extend({}, d[6]), {key: 'b', value: 5.5, x: 5.25});

  // Add groupby field
  df.update(gb, [field('key')]).run();
  assert.strictEqual(db.pulse.add.length, 0);
  assert.strictEqual(db.pulse.rem.length, 0);
  assert.strictEqual(db.pulse.mod.length, 7);

  d = c0.value;
  assert.deepStrictEqual(extend({}, d[0]), {key: 'a', value: 1, x: 1.5});
  assert.deepStrictEqual(extend({}, d[1]), {key: 'a', value: 1, x: 1.5});
  assert.deepStrictEqual(extend({}, d[2]), {key: 'a', value: 2, x: 1.5});
  assert.deepStrictEqual(extend({}, d[3]), {key: 'a', value: 4, x: 4});
  assert.deepStrictEqual(extend({}, d[4]), {key: 'b', value: 3, x: 3});
  assert.deepStrictEqual(extend({}, d[5]), {key: 'b', value: 5, x: 5.25});
  assert.deepStrictEqual(extend({}, d[6]), {key: 'b', value: 5.5, x: 5.25});

  // Remove values
  df.pulse(c0, changeset().remove(t => t.value == 2 || t.value == 5.5)).run();
  assert.strictEqual(db.pulse.add.length, 0);
  assert.strictEqual(db.pulse.rem.length, 2);
  assert.strictEqual(db.pulse.mod.length, 5); // reflow: non-adds/rems should be in mod

  d = c0.value;
  assert.deepStrictEqual(extend({}, d[0]), {key: 'a', value: 1, x: 1});
  assert.deepStrictEqual(extend({}, d[1]), {key: 'a', value: 1, x: 1});
  assert.deepStrictEqual(extend({}, d[2]), {key: 'a', value: 4, x: 4});
  assert.deepStrictEqual(extend({}, d[3]), {key: 'b', value: 3, x: 3});
  assert.deepStrictEqual(extend({}, d[4]), {key: 'b', value: 5, x: 5});
});

test('DotBin handles empty input', () => {
  const errors = [];

  var df = new Dataflow().logger({
        level() {},
        error: err => errors.push(err),
        warn() {},
        info() {},
        debug() {}
      }),
      c0 = df.add(Collect),
      db = df.add(DotBin, {
        field: field('value'),
        step: 1,
        pulse: c0,
        as: 'x'
      });

  // Run with no data
  df.run();
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(c0.value, []);

  // Insert data, then remove all of it
  const data = [{value: 1}, {value: 3}];
  df.pulse(c0, changeset().insert(data)).run();
  assert.deepStrictEqual(c0.value.map(tuple => extend({}, tuple)), [{value: 1, x: 1}, {value: 3, x: 3}]);

  df.pulse(c0, changeset().remove(data)).run();
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(c0.value, []);
  assert.strictEqual(db.pulse.rem.length, 2);
});
