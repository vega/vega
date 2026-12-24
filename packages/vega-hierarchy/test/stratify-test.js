import assert from 'node:assert/strict';
import { test } from 'node:test';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect} from 'vega-transforms';
import { stratify as Stratify } from '../index.js';

test('Stratify tuples', () => {
  const data = [
    {id: 'a'},
    {id: 'b', pid: 'a'},
    {id: 'c', pid: 'a'},
    {id: 'd', pid: 'c'}
  ];

  // Setup tree stratification
  var df = new Dataflow(),
      collect = df.add(Collect),
      nest = df.add(Stratify, {
        key: field('id'),
        parentKey: field('pid'),
        pulse: collect
      }),
      out = df.add(Collect, {pulse: nest});

  // build tree
  df.pulse(collect, changeset().insert(data)).run();
  assert.deepStrictEqual(out.value.slice(), data);
  var root = out.value.root;
  assert.strictEqual(root.data, data[0]);
  assert.strictEqual(root.children[0].data, data[1]);
  assert.strictEqual(root.children[1].data, data[2]);
  assert.strictEqual(root.children[1].children[0].data, data[3]);
  assert.strictEqual(Object.keys(root.lookup).length, data.length);
});

test('Stratify empty data', () => {
  // Setup tree stratification
  var df = new Dataflow(),
      collect = df.add(Collect),
      nest = df.add(Stratify, {
        key: field('id'),
        parentKey: field('pid'),
        pulse: collect
      }),
      out = df.add(Collect, {pulse: nest});

  df.pulse(collect, changeset().insert([])).run();
  assert.strictEqual(out.value.length, 0);
  var root = out.value.root;
  assert.strictEqual(root.children, undefined);
  assert.deepStrictEqual(root.lookup, {});
});
