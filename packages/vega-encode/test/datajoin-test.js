import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field, truthy } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect } from 'vega-transforms';
import { datajoin as DataJoin } from '../index.js';

test('DataJoin joins tuples and items', () => {
  const data = [
    {key: 'a', value: 1},
    {key: 'b', value: 2},
    {key: 'c', value: 3}
  ];

  var df = new Dataflow(),
      c0 = df.add(Collect),
      dj = df.add(DataJoin, {key: field('key'), pulse: c0});

  // Insert data, check for resulting items
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(dj.pulse.add.length, 3);
  assert.strictEqual(dj.pulse.rem.length, 0);
  assert.strictEqual(dj.pulse.mod.length, 0);
  assert.strictEqual(dj.pulse.add[0].datum, data[0]);
  assert.strictEqual(dj.pulse.add[1].datum, data[1]);
  assert.strictEqual(dj.pulse.add[2].datum, data[2]);

  // Redundant add should not change output size
  // Fake changeset to test invalid insert
  df.pulse(c0, {
    pulse: function(p) {
      p.add.push(data[0]);
      return p;
    }
  }).run();
  assert.strictEqual(dj.pulse.add.length, 0);
  assert.strictEqual(dj.pulse.rem.length, 0);
  assert.strictEqual(dj.pulse.mod.length, 1);
  assert.strictEqual(dj.pulse.mod[0].datum, data[0]);

  // Remove datum, check for fewer items
  df.pulse(c0, changeset().remove(data[0])).run();
  assert.strictEqual(dj.pulse.add.length, 0);
  assert.strictEqual(dj.pulse.rem.length, 1);
  assert.strictEqual(dj.pulse.mod.length, 0);
  assert.strictEqual(dj.pulse.rem[0].datum, data[0]);

  // Re-introduce datum, check for increased items
  df.pulse(c0, changeset().insert(data[0])).run();
  assert.strictEqual(dj.pulse.add.length, 1);
  assert.strictEqual(dj.pulse.rem.length, 0);
  assert.strictEqual(dj.pulse.mod.length, 0);
  assert.strictEqual(dj.pulse.add[0].datum, data[0]);

  // Modify datum, check for modified item
  df.pulse(c0, changeset().modify(data[1], 'value', 5)).run();
  assert.strictEqual(dj.pulse.add.length, 0);
  assert.strictEqual(dj.pulse.rem.length, 0);
  assert.strictEqual(dj.pulse.mod.length, 1);
  assert.strictEqual(dj.pulse.mod[0].datum, data[1]);
});

test('DataJoin garbage collects if requested', () => {
  var df = new Dataflow(),
      c0 = df.add(Collect),
      dj = df.add(DataJoin, {clean: true, pulse: c0}),
      n = df.cleanThreshold + 1;

  function generate() {
    for (var data = [], i = 0; i < n; ++i) {
      data.push({index: i});
    }
    return data;
  }

  // burn in by filling up to threshold, then remove all
  df.pulse(c0, changeset().insert(generate())).run();
  df.pulse(c0, changeset().remove(truthy)).run();
  assert.strictEqual(dj.value.empty, 0, 'Zero empty map entries');
});
