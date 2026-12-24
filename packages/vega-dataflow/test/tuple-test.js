import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('ingest wraps primitive values and dates', () => {
  const date = new Date(2020, 0, 1);
  const tuple = vega.ingest(date);
  assert.notStrictEqual(tuple, date);
  assert.strictEqual(tuple.data, date);
  assert.strictEqual(vega.ingest(5).data, 5);
  assert.strictEqual(vega.ingest('a').data, 'a');
});

test('ingest keeps objects as tuples', () => {
  const object = {value: 1};
  assert.strictEqual(vega.ingest(object), object);
  assert.ok(vega.tupleid(object));
});
