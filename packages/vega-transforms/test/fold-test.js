import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, fold as Fold} from '../index.js';

test('Fold folds tuples', () => {
  const data = [
    {a:'!', b:5, c:7},
    {a:'?', b:2, c:4}
  ];

  var fields = ['b', 'c'].map(k => field(k)),
      df = new Dataflow(),
      c0 = df.add(Collect),
      fd = df.add(Fold, {fields: fields, pulse: c0}),
      out = df.add(Collect, {pulse: fd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  assert.strictEqual(d.length, 4);
  assert.strictEqual(d[0].key, 'b'); assert.strictEqual(d[0].value, 5); assert.strictEqual(d[0].a, '!');
  assert.strictEqual(d[1].key, 'c'); assert.strictEqual(d[1].value, 7); assert.strictEqual(d[1].a, '!');
  assert.strictEqual(d[2].key, 'b'); assert.strictEqual(d[2].value, 2); assert.strictEqual(d[2].a, '?');
  assert.strictEqual(d[3].key, 'c'); assert.strictEqual(d[3].value, 4); assert.strictEqual(d[3].a, '?');

  // -- process mods
  df.pulse(c0, changeset().modify(data[1], 'b', 9)).run();
  d = out.value;
  assert.strictEqual(d[2].key, 'b'); assert.strictEqual(d[2].value, 9); assert.strictEqual(d[2].a, '?');

  // -- process rems
  df.pulse(c0, changeset().remove(data[0])).run();
  d = out.value;
  assert.strictEqual(d.length, 2);
  assert.strictEqual(d[0].key, 'b'); assert.strictEqual(d[0].value, 9); assert.strictEqual(d[0].a, '?');
  assert.strictEqual(d[1].key, 'c'); assert.strictEqual(d[1].value, 4); assert.strictEqual(d[1].a, '?');
});
