import assert from 'node:assert/strict';
import { test } from 'node:test';
import {compare} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect} from '../index.js';

test('Collect collects tuples', () => {
  const data = [
    {'id': 1, 'value': 'foo'},
    {'id': 3, 'value': 'bar'},
    {'id': 5, 'value': 'baz'}
  ];

  var df = new Dataflow(),
      so = df.add(null),
      c0 = df.add(Collect, {sort:so});

  df.run(); // initialize
  assert.strictEqual(c0.value.length, 0);
  assert.strictEqual(!!c0.modified(), false);

  // add data
  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(c0.value.length, 3);
  assert.strictEqual(c0.value[0], data[0]);
  assert.strictEqual(c0.value[1], data[1]);
  assert.strictEqual(c0.value[2], data[2]);
  assert.strictEqual(!!c0.modified(), true);

  // sort data
  df.update(so, compare('value')).run();
  assert.strictEqual(c0.value.length, 3);
  assert.strictEqual(c0.value[0], data[1]);
  assert.strictEqual(c0.value[1], data[2]);
  assert.strictEqual(c0.value[2], data[0]);
  assert.strictEqual(!!c0.modified(), true);

  // add new data
  data.push({id:2, value:'abc'});
  df.pulse(c0, changeset().insert(data[3])).run();
  assert.strictEqual(c0.value.length, 4);
  assert.strictEqual(c0.value[0], data[3]);
  assert.strictEqual(c0.value[1], data[1]);
  assert.strictEqual(c0.value[2], data[2]);
  assert.strictEqual(c0.value[3], data[0]);
  assert.strictEqual(!!c0.modified(), true);

  // remove data
  df.pulse(c0, changeset().remove(data[1])).run();
  assert.strictEqual(c0.value.length, 3);
  assert.strictEqual(c0.value[0], data[3]);
  assert.strictEqual(c0.value[1], data[2]);
  assert.strictEqual(c0.value[2], data[0]);
  assert.strictEqual(!!c0.modified(), true);

  // modify data
  df.pulse(c0, changeset().modify(data[0], 'value', 'boo')).run();
  assert.strictEqual(c0.value.length, 3);
  assert.strictEqual(c0.value[0], data[3]);
  assert.strictEqual(c0.value[1], data[2]);
  assert.strictEqual(c0.value[2], data[0]);
  assert.strictEqual(!!c0.modified(), true);

  // do nothing
  df.touch(c0).run();
  assert.strictEqual(c0.value.length, 3);
  assert.strictEqual(!!c0.modified(), false);
});
