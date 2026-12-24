import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dataflow, changeset } from 'vega-dataflow';
import { field, truthy } from 'vega-util';
import { collect as Collect, tupleindex as TupleIndex } from '../index.js';

test('TupleIndex maintains an index of tuples', () => {
  const data = [
    {'id': 1, 'value': 'foo'},
    {'id': 3, 'value': 'bar'},
    {'id': 5, 'value': 'baz'}
  ];

  var id = field('id'),
      va = field('value'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      fi = df.add(null), // populate with field accessor later
      ti = df.add(TupleIndex, {field:fi, pulse:c0}),
      map;

  df.update(fi, id).run(); // initialize

  // add data
  df.pulse(c0, changeset().insert(data)).run();
  map = ti.value;
  assert.strictEqual(map.size, 3);
  assert.strictEqual(map.get(1), data[0]);
  assert.strictEqual(map.get(3), data[1]);
  assert.strictEqual(map.get(5), data[2]);
  assert.strictEqual(map.get(0), undefined);
  assert.strictEqual(ti.modified(), true);

  // change key field value
  df.pulse(c0, changeset().modify(data[0], 'id', 2)).run();
  map = ti.value;
  assert.strictEqual(map.size, 3);
  assert.strictEqual(map.get(2), data[0]);
  assert.strictEqual(map.get(3), data[1]);
  assert.strictEqual(map.get(5), data[2]);
  assert.strictEqual(map.get(1), undefined);
  assert.strictEqual(ti.modified(), true);

  // change non-key field value
  df.pulse(c0, changeset().modify(data[1], 'value', 'boo')).run();
  map = ti.value;
  assert.strictEqual(map.size, 3);
  assert.strictEqual(map.get(2), data[0]);
  assert.strictEqual(map.get(3), data[1]);
  assert.strictEqual(map.get(5), data[2]);
  assert.strictEqual(map.get(1), undefined);
  assert.strictEqual(ti.modified(), true); // should signal changes to data

  // do nothing
  df.touch(c0).touch(ti).run();
  map = ti.value;
  assert.strictEqual(map.size, 3);
  assert.strictEqual(ti.modified(), false);

  // change field being indexed
  df.update(fi, va).run();
  map = ti.value;
  assert.strictEqual(map.size, 3);
  assert.strictEqual(map.get('foo'), data[0]);
  assert.strictEqual(map.get('boo'), data[1]);
  assert.strictEqual(map.get('baz'), data[2]);
  assert.strictEqual(map.get(2), undefined);
  assert.strictEqual(map.get(3), undefined);
  assert.strictEqual(map.get(5), undefined);
  assert.strictEqual(ti.modified(), true);

  // remove data
  df.pulse(c0, changeset().remove(data[1])).run();
  assert.strictEqual(map.size, 2);
  assert.strictEqual(map.get('foo'), data[0]);
  assert.strictEqual(map.get('boo'), undefined);
  assert.strictEqual(map.get('baz'), data[2]);
  assert.strictEqual(ti.modified(), true);
});

test('TupleIndex does not leak memory', () => {
  var df = new Dataflow(),
      c0 = df.add(Collect),
      ti = df.add(TupleIndex, {field: field('id'), pulse: c0}),
      n = df.cleanThreshold + 1;

  function generate() {
    for (var data = [], i=0; i<n; ++i) {
      data.push({id: i});
    }
    return data;
  }

  // burn in by filling up to threshold, then remove all
  df.pulse(c0, changeset().insert(generate())).run();
  df.pulse(c0, changeset().remove(truthy)).run();
  assert.strictEqual(ti.value.empty, 0, 'Zero empty map entries');
});
