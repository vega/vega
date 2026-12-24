import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, project as Project} from '../index.js';

test('Project copies tuples', () => {
  const data = [{'id': 0}, {'id': 1}];

  var id = field('id'),
      df = new Dataflow(),
      c = df.add(Collect),
      r = df.add(Project, {pulse:c}),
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

test('Project projects tuples', () => {
  const data = [{'id': 0, 'foo': 'a'}, {'id': 1, 'foo': 'b'}];

  var id = field('id'),
      df = new Dataflow(),
      c = df.add(Collect),
      r = df.add(Project, {
          fields: [id],
          pulse: c
        }),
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

test('Project aliases tuples', () => {
  const data = [{'id': 0, 'foo': 'a'}, {'id': 1, 'foo': 'b'}];

  var id = field('id'),
      foo = field('foo'),
      key = field('key'),
      df = new Dataflow(),
      c = df.add(Collect),
      r = df.add(Project, {
          fields: [id, foo],
          as: ['key'],
          pulse: c
        }),
      p;

  // test initial insert
  df.pulse(c, changeset().insert(data)).run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 2);
  assert.strictEqual(p.rem.length, 0);
  assert.strictEqual(p.mod.length, 0);
  assert.notStrictEqual(p.add[0], data[0]);
  assert.notStrictEqual(p.add[1], data[1]);
  assert.deepStrictEqual(p.add.map(key), [0, 1]);
  assert.deepStrictEqual(p.add.map(foo), ['a', 'b']);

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
  assert.strictEqual(key(p.add[0]), 0);
  assert.strictEqual(key(p.rem[0]), 0);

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
  assert.deepStrictEqual(p.mod.map(key), [2, 3]);
  assert.deepStrictEqual(p.mod.map(foo), ['a', 'b']);

  // test tuple removal
  df.pulse(c, changeset().remove(data)).run();
  p = r.pulse;
  assert.strictEqual(p.add.length, 0);
  assert.strictEqual(p.rem.length, 2);
  assert.strictEqual(p.mod.length, 0);
  p.rem.sort((a, b) => a.key - b.key);
  assert.notStrictEqual(p.rem[0], data[0]);
  assert.notStrictEqual(p.rem[1], data[1]);
  assert.deepStrictEqual(p.rem.map(key), [2, 3]);
  assert.deepStrictEqual(p.rem.map(foo), ['a', 'b']);
});

test('Project projects tuples with nested properties', () => {
  const data = [
    {'id': 0, 'obj': {'foo': {'bar': 'a'}}},
    {'id': 1, 'obj': {'foo': {'bar': 'b'}}}
  ];

  var id = field('id'),
      foo = field('foo'),
      obj = field('obj.foo.bar'),
      df = new Dataflow(),
      c = df.add(Collect),
      r = df.add(Project, {
          fields: [id, obj],
          as: ['id', 'foo'],
          pulse: c
        }),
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
  assert.deepStrictEqual(p.add.map(foo), ['a', 'b']);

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
  assert.deepStrictEqual(p.mod.map(foo), ['a', 'b']);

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
  assert.deepStrictEqual(p.rem.map(foo), ['a', 'b']);
});
