import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field, truthy } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect, relay as Relay } from '../index.js';

test('Relay propagates pulse', () => {
  const data = [{'id': 0}, {'id': 1}];

  var df = new Dataflow(),
      c = df.add(Collect),
      n = df.add(Relay, {derive: false, pulse:c}),
      p;

  df.pulse(c, changeset().insert(data)).run();
  p = n.pulse;
  assert.strictEqual(p, c.pulse);
  assert.strictEqual(p.source, c.value);
  assert.strictEqual(p.add.length, 2);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 0);
});

test('Relay relays derived tuples', () => {
  const data = [{'id': 0}, {'id': 1}];

  var id = field('id'),
      df = new Dataflow(),
      c = df.add(Collect),
      r = df.add(Relay, {derive: true, pulse:c}),
      p;

  // test initial insert
  df.pulse(c, changeset().insert(data)).run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 2);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 0);
  assert.notStrictEqual(p.add[0], data[0]);
  assert.notStrictEqual(p.add[1], data[1]);
  assert.deepStrictEqual(p.add.map(id), [0, 1]);

  // test simultaneous remove and add
  // fake changeset to test invalid configuration
  df.pulse(c, {
    pulse: function(p) {
      p.add.push(data[0]);
      p.rem.push(data[0]);
      return p;
    }
  }).run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 1);
  assert.strictEqual(p.rem.length, 1);
  assert.strictEqual(p.mod.length, 0);
  assert.notStrictEqual(p.add[0], data[0]);
  assert.notStrictEqual(p.rem[0], data[0]);
  assert.strictEqual(id(p.add[0]), 0);
  assert.strictEqual(id(p.rem[0]), 0);

  // test tuple modification
  df.pulse(c, changeset()
    .modify(() => 1, 'id', t => t.id + 2))
    .run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 0);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 2);
  assert.notStrictEqual(p.mod[0], data[0]);
  assert.notStrictEqual(p.mod[1], data[1]);
  assert.deepStrictEqual(p.mod.map(id), [2, 3]);

  // test tuple removal
  df.pulse(c, changeset().remove(data)).run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 0);
  assert.strictEqual(p.rem.length, 2);
  assert.strictEqual(p.mod.length, 0);
  p.rem.sort((a, b) => a.id - b.id);
  assert.notStrictEqual(p.rem[0], data[0]);
  assert.notStrictEqual(p.rem[1], data[1]);
  assert.deepStrictEqual(p.rem.map(id), [2, 3]);
});

test('Relay flags modified fields and handles multi-pulse', () => {
  var data1 = [{id: 0, foo: 1}, {id: 1, foo: 2}],
      data2 = [{id: 4, bar: 3}, {id: 5, bar: 4}];

  var id = field('id'),
      df = new Dataflow(),
      c1 = df.add(Collect),
      c2 = df.add(Collect),
      r = df.add(Relay, {derive: true, pulse:[c1, c2]}),
      p;

  // test initial insert
  df.pulse(c1, changeset().insert(data1))
    .pulse(c2, changeset().insert(data2))
    .run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 4);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 0);
  assert.notStrictEqual(p.add[0], data1[0]);
  assert.notStrictEqual(p.add[1], data1[1]);
  assert.deepStrictEqual(p.add.map(id), [0, 1, 4, 5]);

  // test tuple modification
  df.pulse(c1, changeset()
    .modify(truthy, 'id', t => t.id + 2))
    .run();
  p = r.pulse;
  assert.ok(p.modified('id'));
  assert.ok(p.modified('foo'));
  assert.ok(!p.modified('bar'));
  assert.strictEqual(p.add.length, 0);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 2);
  assert.notStrictEqual(p.mod[0], data1[0]);
  assert.notStrictEqual(p.mod[1], data1[1]);
  assert.deepStrictEqual(p.mod.map(id), [2, 3]);
});
