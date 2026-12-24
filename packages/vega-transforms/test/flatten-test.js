import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, flatten as Flatten} from '../index.js';

test('Flatten flattens arrays', () => {
  const data = [
    { k: 'a', v: [ 1, 2 ] },
    { k: 'b', v: [ 3, 4, 5 ] }
  ];

  var v = field('v'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      fl = df.add(Flatten, {fields: [v], pulse: c0}),
      out = df.add(Collect, {pulse: fl}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 5);
  assert.strictEqual(d[0].k, 'a'); assert.strictEqual(d[0].v, 1);
  assert.strictEqual(d[1].k, 'a'); assert.strictEqual(d[1].v, 2);
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].v, 3);
  assert.strictEqual(d[3].k, 'b'); assert.strictEqual(d[3].v, 4);
  assert.strictEqual(d[4].k, 'b'); assert.strictEqual(d[4].v, 5);
  assert.strictEqual(fl.pulse.fields['v'], true);

  // -- process mods
  df.pulse(c0, changeset().modify(data[0], 'v', [1, 9])).run();
  d = out.value;
  assert.strictEqual(d.length, 5);
  assert.strictEqual(d[0].k, 'a'); assert.strictEqual(d[0].v, 1);
  assert.strictEqual(d[1].k, 'a'); assert.strictEqual(d[1].v, 9);
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].v, 3);
  assert.strictEqual(d[3].k, 'b'); assert.strictEqual(d[3].v, 4);
  assert.strictEqual(d[4].k, 'b'); assert.strictEqual(d[4].v, 5);

  // -- process rems
  df.pulse(c0, changeset().remove(data[0])).run();
  d = out.value;
  assert.strictEqual(d.length, 3);
  assert.strictEqual(d[0].k, 'b'); assert.strictEqual(d[0].v, 3);
  assert.strictEqual(d[1].k, 'b'); assert.strictEqual(d[1].v, 4);
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].v, 5);
});

test('Flatten flattens parallel arrays', () => {
  const data = [
    { k: 'a', a: [ 1, 2 ], b: [ 'A', 'B'] },
    { k: 'b', a: [ 3, 4, 5 ], b: [ 'C', 'D', 'E' ]}
  ];

  var a = field('a'),
      b = field('b'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      fl = df.add(Flatten, {fields: [a, b], pulse: c0}),
      out = df.add(Collect, {pulse: fl}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 5);
  assert.strictEqual(d[0].k, 'a'); assert.strictEqual(d[0].a, 1); assert.strictEqual(d[0].b, 'A');
  assert.strictEqual(d[1].k, 'a'); assert.strictEqual(d[1].a, 2); assert.strictEqual(d[1].b, 'B');
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].a, 3); assert.strictEqual(d[2].b, 'C');
  assert.strictEqual(d[3].k, 'b'); assert.strictEqual(d[3].a, 4); assert.strictEqual(d[3].b, 'D');
  assert.strictEqual(d[4].k, 'b'); assert.strictEqual(d[4].a, 5); assert.strictEqual(d[4].b, 'E');

  // -- process mods
  df.pulse(c0, changeset().modify(data[0], 'a', [1, 9])).run();
  d = out.value;
  assert.strictEqual(d.length, 5);
  assert.strictEqual(d[0].k, 'a'); assert.strictEqual(d[0].a, 1); assert.strictEqual(d[0].b, 'A');
  assert.strictEqual(d[1].k, 'a'); assert.strictEqual(d[1].a, 9); assert.strictEqual(d[1].b, 'B');
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].a, 3); assert.strictEqual(d[2].b, 'C');
  assert.strictEqual(d[3].k, 'b'); assert.strictEqual(d[3].a, 4); assert.strictEqual(d[3].b, 'D');
  assert.strictEqual(d[4].k, 'b'); assert.strictEqual(d[4].a, 5); assert.strictEqual(d[4].b, 'E');

  // -- process rems
  df.pulse(c0, changeset().remove(data[0])).run();
  d = out.value;
  assert.strictEqual(d.length, 3);
  assert.strictEqual(d[0].k, 'b'); assert.strictEqual(d[0].a, 3); assert.strictEqual(d[0].b, 'C');
  assert.strictEqual(d[1].k, 'b'); assert.strictEqual(d[1].a, 4); assert.strictEqual(d[1].b, 'D');
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].a, 5); assert.strictEqual(d[2].b, 'E');
});


test('Flatten flattens and adds index field', () => {
  const data = [
    { k: 'a', v: [ 1, 2 ] },
    { k: 'b', v: [ 3, 4, 5 ] }
  ];

  var v = field('v'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      fl = df.add(Flatten, {fields: [v], pulse: c0, index: 'foo'}),
      out = df.add(Collect, {pulse: fl}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 5);
  assert.strictEqual(d[0].k, 'a'); assert.strictEqual(d[0].foo, 0);
  assert.strictEqual(d[1].k, 'a'); assert.strictEqual(d[1].foo, 1);
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].foo, 0);
  assert.strictEqual(d[3].k, 'b'); assert.strictEqual(d[3].foo, 1);
  assert.strictEqual(d[4].k, 'b'); assert.strictEqual(d[4].foo, 2);
  assert.strictEqual(fl.pulse.fields['v'], true);
  assert.strictEqual(fl.pulse.fields['foo'], true);

  // -- process mods
  df.pulse(c0, changeset().modify(data[0], 'v', [1, 9])).run();
  d = out.value;
  assert.strictEqual(d.length, 5);
  assert.strictEqual(d[0].k, 'a'); assert.strictEqual(d[0].foo, 0);
  assert.strictEqual(d[1].k, 'a'); assert.strictEqual(d[1].foo, 1);
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].foo, 0);
  assert.strictEqual(d[3].k, 'b'); assert.strictEqual(d[3].foo, 1);
  assert.strictEqual(d[4].k, 'b'); assert.strictEqual(d[4].foo, 2);

  // -- process rems
  df.pulse(c0, changeset().remove(data[0])).run();
  d = out.value;
  assert.strictEqual(d.length, 3);
  assert.strictEqual(d[0].k, 'b'); assert.strictEqual(d[0].foo, 0);
  assert.strictEqual(d[1].k, 'b'); assert.strictEqual(d[1].foo, 1);
  assert.strictEqual(d[2].k, 'b'); assert.strictEqual(d[2].foo, 2);
});
