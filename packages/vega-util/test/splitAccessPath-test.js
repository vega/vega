import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('splitAccessPath parses field accessor paths', () => {
  assert.deepStrictEqual(vega.splitAccessPath('x'), ['x']);
  assert.deepStrictEqual(vega.splitAccessPath('x\\'), ['x']);
  assert.deepStrictEqual(vega.splitAccessPath('\\x'), ['x']);
  assert.deepStrictEqual(vega.splitAccessPath('x\\.y'), ['x.y']);
  assert.deepStrictEqual(vega.splitAccessPath('[x.y]'), ['x.y']);
  assert.deepStrictEqual(vega.splitAccessPath("['x.y']"), ['x.y']);
  assert.deepStrictEqual(vega.splitAccessPath('[1].x'), ['1', 'x']);
  assert.deepStrictEqual(vega.splitAccessPath('x["y"].z'), ['x', 'y', 'z']);
  assert.deepStrictEqual(vega.splitAccessPath('x[y].z'), ['x', 'y', 'z']);
  assert.deepStrictEqual(vega.splitAccessPath('x["a.b"].z'), ['x', 'a.b', 'z']);
  assert.deepStrictEqual(vega.splitAccessPath('x[a.b].z'), ['x', 'a.b', 'z']);
  assert.deepStrictEqual(vega.splitAccessPath('x[a b].z'), ['x', 'a b', 'z']);
  assert.deepStrictEqual(vega.splitAccessPath('x.a b.z'), ['x', 'a b', 'z']);
  assert.deepStrictEqual(vega.splitAccessPath('y\\[foo\\]'), ['y[foo]']);
  assert.deepStrictEqual(vega.splitAccessPath('y\\[foo'), ['y[foo']);
  assert.deepStrictEqual(vega.splitAccessPath('yfoo\\]'), ['yfoo]']);
  assert.deepStrictEqual(vega.splitAccessPath("\\[\\'foo\\'\\]"), ["['foo']"]);
  assert.deepStrictEqual(vega.splitAccessPath('\\a\\b\\c'), ['abc']);
});
