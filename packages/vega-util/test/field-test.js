import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('field creates a field accessor', () => {
  let f = vega.field('x');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x');
  assert.deepStrictEqual(vega.accessorFields(f), ['x']);
  assert.strictEqual(f({x:'foo'}), 'foo');
  assert.strictEqual(f({x:0}), 0);

  f = vega.field('x\\.y');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x.y');
  assert.deepStrictEqual(vega.accessorFields(f), ['x.y']);
  assert.strictEqual(f({'x.y':'foo'}), 'foo');
  assert.strictEqual(f({'x.y':0}), 0);

  f = vega.field('[x.y]');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x.y');
  assert.deepStrictEqual(vega.accessorFields(f), ['x.y']);
  assert.strictEqual(f({'x.y':'foo'}), 'foo');
  assert.strictEqual(f({'x.y':0}), 0);

  f = vega.field("['x.y']");
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x.y');
  assert.deepStrictEqual(vega.accessorFields(f), ['x.y']);
  assert.strictEqual(f({'x.y':'foo'}), 'foo');
  assert.strictEqual(f({'x.y':0}), 0);

  f = vega.field('[1].x');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), '[1].x');
  assert.deepStrictEqual(vega.accessorFields(f), ['[1].x']);
  assert.strictEqual(f([{x:'foo'},{x:'bar'}]), 'bar');
  assert.strictEqual(f([{x:1},{x:0}]), 0);

  f = vega.field('x["y"].z');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x["y"].z');
  assert.deepStrictEqual(vega.accessorFields(f), ['x["y"].z']);
  assert.strictEqual(f({x:{y:{z:'bar'}}}), 'bar');
  assert.strictEqual(f({x:{y:{z:0}}}), 0);

  f = vega.field('x[y].z');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x[y].z');
  assert.deepStrictEqual(vega.accessorFields(f), ['x[y].z']);
  assert.strictEqual(f({x:{y:{z:'bar'}}}), 'bar');
  assert.strictEqual(f({x:{y:{z:0}}}), 0);

  f = vega.field('x["a.b"].z');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x["a.b"].z');
  assert.deepStrictEqual(vega.accessorFields(f), ['x["a.b"].z']);
  assert.strictEqual(f({x:{'a.b':{z:'bar'}}}), 'bar');
  assert.strictEqual(f({x:{'a.b':{z:0}}}), 0);

  f = vega.field('x[a.b].z');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x[a.b].z');
  assert.deepStrictEqual(vega.accessorFields(f), ['x[a.b].z']);
  assert.strictEqual(f({x:{'a.b':{z:'bar'}}}), 'bar');
  assert.strictEqual(f({x:{'a.b':{z:0}}}), 0);

  f = vega.field('x[a b].z');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x[a b].z');
  assert.deepStrictEqual(vega.accessorFields(f), ['x[a b].z']);
  assert.strictEqual(f({x:{'a b':{z:'bar'}}}), 'bar');
  assert.strictEqual(f({x:{'a b':{z:0}}}), 0);

  f = vega.field('x.a b.z');
  assert.strictEqual(typeof f, 'function');
  assert.strictEqual(vega.accessorName(f), 'x.a b.z');
  assert.deepStrictEqual(vega.accessorFields(f), ['x.a b.z']);
  assert.strictEqual(f({x:{'a b':{z:'bar'}}}), 'bar');
  assert.strictEqual(f({x:{'a b':{z:0}}}), 0);
});
