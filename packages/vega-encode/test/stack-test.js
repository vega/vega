import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect } from 'vega-transforms';
import { stack as Stack } from '../index.js';

test('Stack stacks numeric values', () => {
  const data = [
    {key: 'a', value: 1},
    {key: 'a', value: 2},
    {key: 'b', value: 3},
    {key: 'b', value: 4}
  ];

  var df = new Dataflow(),
      gb = df.add([]),
      c0 = df.add(Collect),
      st = df.add(Stack, {
        groupby: gb,
        field: field('value'),
        pulse: c0
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(st.pulse.add.length, 4);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 0);

  let d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 3);
  assert.strictEqual(d[2].y1, 6);
  assert.strictEqual(d[3].y0, 6);
  assert.strictEqual(d[3].y1, 10);

  // Add groupby field
  df.update(gb, [field('key')]).run();
  assert.strictEqual(st.pulse.add.length, 0);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 4);

  d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 0);
  assert.strictEqual(d[2].y1, 3);
  assert.strictEqual(d[3].y0, 3);
  assert.strictEqual(d[3].y1, 7);
});

test('Stack stacks negative values', () => {
  const data = [
    {key: 'a', value: -1},
    {key: 'a', value: 2},
    {key: 'b', value: 3},
    {key: 'b', value: -4}
  ];

  var df = new Dataflow(),
      gb = df.add([]),
      c0 = df.add(Collect),
      st = df.add(Stack, {
        groupby: gb,
        field: field('value'),
        pulse: c0
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(st.pulse.add.length, 4);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 0);

  let d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, -1);
  assert.strictEqual(d[1].y0, 0);
  assert.strictEqual(d[1].y1, 2);
  assert.strictEqual(d[2].y0, 2);
  assert.strictEqual(d[2].y1, 5);
  assert.strictEqual(d[3].y0, -1);
  assert.strictEqual(d[3].y1, -5);

  // Add groupby field
  df.update(gb, [field('key')]).run();
  assert.strictEqual(st.pulse.add.length, 0);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 4);

  d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, -1);
  assert.strictEqual(d[1].y0, 0);
  assert.strictEqual(d[1].y1, 2);
  assert.strictEqual(d[2].y0, 0);
  assert.strictEqual(d[2].y1, 3);
  assert.strictEqual(d[3].y0, 0);
  assert.strictEqual(d[3].y1, -4);
});

test('Stack stacks coerced string values', () => {
  const data = [
    {key: 'a', value: '1'},
    {key: 'a', value: '2'},
    {key: 'b', value: '3'},
    {key: 'b', value: '4'}
  ];

  var df = new Dataflow(),
      gb = df.add([]),
      c0 = df.add(Collect),
      st = df.add(Stack, {
        groupby: gb,
        field: field('value'),
        pulse: c0
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(st.pulse.add.length, 4);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 0);

  let d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 3);
  assert.strictEqual(d[2].y1, 6);
  assert.strictEqual(d[3].y0, 6);
  assert.strictEqual(d[3].y1, 10);

  // Add groupby field
  df.update(gb, [field('key')]).run();
  assert.strictEqual(st.pulse.add.length, 0);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 4);

  d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 0);
  assert.strictEqual(d[2].y1, 3);
  assert.strictEqual(d[3].y0, 3);
  assert.strictEqual(d[3].y1, 7);
});

test('Stack stacks null and empty string groups separately', () => {
  const data = [
    {key: null, value: 1},
    {key: null, value: 2},
    {key: '', value: 3},
    {key: '', value: 4}
  ];

  var df = new Dataflow(),
      c0 = df.add(Collect),
      st = df.add(Stack, {
        groupby: [field('key')],
        field: field('value'),
        pulse: c0
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(st.pulse.add.length, 4);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 0);

  const d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 0);
  assert.strictEqual(d[2].y1, 3);
  assert.strictEqual(d[3].y0, 3);
  assert.strictEqual(d[3].y1, 7);
});

test('Stack stacks zero and false groups separately', () => {
  const data = [
    {key: 0, value: 1},
    {key: 0, value: 2},
    {key: false, value: 3},
    {key: false, value: 4}
  ];

  var df = new Dataflow(),
      c0 = df.add(Collect),
      st = df.add(Stack, {
        groupby: [field('key')],
        field: field('value'),
        pulse: c0
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(st.pulse.add.length, 4);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 0);

  const d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 0);
  assert.strictEqual(d[2].y1, 3);
  assert.strictEqual(d[3].y0, 3);
  assert.strictEqual(d[3].y1, 7);
});

test('Stack stacks multi-field groups with commas separately', () => {
  const data = [
    {u: 'a,b', v: 'c', value: 1},
    {u: 'a,b', v: 'c', value: 2},
    {u: 'a', v: 'b,c', value: 3},
    {u: 'a', v: 'b,c', value: 4}
  ];

  var df = new Dataflow(),
      c0 = df.add(Collect),
      st = df.add(Stack, {
        groupby: [field('u'), field('v')],
        field: field('value'),
        pulse: c0
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(st.pulse.add.length, 4);
  assert.strictEqual(st.pulse.rem.length, 0);
  assert.strictEqual(st.pulse.mod.length, 0);

  const d = c0.value;
  assert.strictEqual(d[0].y0, 0);
  assert.strictEqual(d[0].y1, 1);
  assert.strictEqual(d[1].y0, 1);
  assert.strictEqual(d[1].y1, 3);
  assert.strictEqual(d[2].y0, 0);
  assert.strictEqual(d[2].y1, 3);
  assert.strictEqual(d[3].y0, 3);
  assert.strictEqual(d[3].y1, 7);
});
