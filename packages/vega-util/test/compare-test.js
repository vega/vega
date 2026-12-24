import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('compare compares numbers', () => {
  const c = vega.compare('x');
  assert.strictEqual(c({x:1}, {x:0}), 1);
  assert.strictEqual(c({x:0}, {x:1}), -1);
  assert.strictEqual(c({x:1}, {x:1}), 0);
  assert.strictEqual(c({x:0}, {x:null}), 1);
  assert.strictEqual(c({x:null}, {x:0}), -1);
  assert.strictEqual(c({x:-1}, {x:null}), 1);
  assert.strictEqual(c({x:null}, {x:-1}), -1);
  assert.strictEqual(c({x:0}, {x:undefined}), 1);
  assert.strictEqual(c({x:undefined}, {x:0}), -1);
  assert.strictEqual(c({x:0}, {x:NaN}), 1);
  assert.strictEqual(c({x:NaN}, {x:0}), -1);
});

test('compare compares strings', () => {
  const c = vega.compare('x');
  assert.strictEqual(c({x:'b'}, {x:'a'}), 1);
  assert.strictEqual(c({x:'a'}, {x:'b'}), -1);
  assert.strictEqual(c({x:'b'}, {x:'b'}), 0);
  assert.strictEqual(c({x:'a'}, {x:''}), 1);
  assert.strictEqual(c({x:''}, {x:'a'}), -1);
  assert.strictEqual(c({x:''}, {x:null}), 1);
  assert.strictEqual(c({x:null}, {x:''}), -1);
  assert.strictEqual(c({x:''}, {x:undefined}), 1);
  assert.strictEqual(c({x:undefined}, {x:''}), -1);
  assert.strictEqual(c({x:''}, {x:NaN}), 1);
  assert.strictEqual(c({x:NaN}, {x:''}), -1);
});

test('compare compares dates', () => {
  const c = vega.compare('x');
  assert.strictEqual(c({x:new Date(1)}, {x:new Date(0)}), 1);
  assert.strictEqual(c({x:new Date(0)}, {x:new Date(1)}), -1);
  assert.strictEqual(c({x:new Date(1)}, {x:new Date(1)}), 0);
  assert.strictEqual(c({x:new Date(0)}, {x:new Date(NaN)}), 1);
  assert.strictEqual(c({x:new Date(NaN)}, {x:new Date(0)}), -1);
  assert.strictEqual(c({x:new Date(NaN)}, {x:new Date(NaN)}), 0);
  assert.strictEqual(c({x:new Date(0)}, {x:null}), 1);
  assert.strictEqual(c({x:null}, {x:new Date(0)}), -1);
  assert.strictEqual(c({x:new Date(0)}, {x:undefined}), 1);
  assert.strictEqual(c({x:undefined}, {x:new Date(0)}), -1);
  assert.strictEqual(c({x:new Date(0)}, {x:NaN}), 1);
  assert.strictEqual(c({x:NaN}, {x:new Date(0)}), -1);
});

test('compare compares null, undefined and NaN', () => {
  const c = vega.compare('x');
  // null and undefined are treated as equivalent
  assert.strictEqual(c({x:null}, {x:undefined}), 0);
  assert.strictEqual(c({x:undefined}, {x:null}), 0);
  // NaN is greater than null or undefined
  assert.strictEqual(c({x:null}, {x:NaN}), -1);
  assert.strictEqual(c({x:NaN}, {x:null}), 1);
  assert.strictEqual(c({x:undefined}, {x:NaN}), -1);
  assert.strictEqual(c({x:NaN}, {x:undefined}), 1);
  // values are equivalent to themselves
  assert.strictEqual(c({x:null}, {x:null}), 0);
  assert.strictEqual(c({x:undefined}, {x:undefined}), 0);
  assert.strictEqual(c({x:NaN}, {x:NaN}), 0);
});

test('compare supports descending order', () => {
  const c = vega.compare('x', 'descending');
  assert.strictEqual(c({x:1}, {x:0}), -1);
  assert.strictEqual(c({x:0}, {x:1}), 1);
  assert.strictEqual(c({x:1}, {x:1}), -0);
  assert.deepStrictEqual(vega.accessorFields(c), ['x']);
});

test('compare supports nested comparison', () => {
  const c = vega.compare(['x', 'y'], ['descending', 'ascending']);
  assert.strictEqual(c({x:1,y:0}, {x:0,y:1}), -1);
  assert.strictEqual(c({x:0,y:1}, {x:1,y:0}), 1);
  assert.strictEqual(c({x:0,y:0}, {x:0,y:1}), -1);
  assert.strictEqual(c({x:0,y:1}, {x:0,y:0}), 1);
  assert.strictEqual(c({x:0,y:0}, {x:0,y:0}), 0);
  assert.deepStrictEqual(vega.accessorFields(c), ['x', 'y']);
});

test('compare supports accessor functions', () => {
  var fx = vega.field('x'),
      fy = vega.field('y'),
      c = vega.compare([fx, fy], ['descending', 'ascending']);
  assert.strictEqual(c({x:1,y:0}, {x:0,y:1}), -1);
  assert.strictEqual(c({x:0,y:1}, {x:1,y:0}), 1);
  assert.strictEqual(c({x:0,y:0}, {x:0,y:1}), -1);
  assert.strictEqual(c({x:0,y:1}, {x:0,y:0}), 1);
  assert.strictEqual(c({x:0,y:0}, {x:0,y:0}), 0);
  assert.deepStrictEqual(vega.accessorFields(c), ['x', 'y']);
});

test('compare returns null for empty or null fields', () => {
  assert.strictEqual(vega.compare(null), null);
  assert.strictEqual(vega.compare(undefined), null);
  assert.strictEqual(vega.compare([]), null);
  assert.strictEqual(vega.compare([null]), null);
  assert.strictEqual(vega.compare([null, undefined]), null);
});

test('compare compares booleans', () => {
  const c = vega.compare('x');
  assert.strictEqual(c({x:true}, {x:false}), 1);
  assert.strictEqual(c({x:false}, {x:true}), -1);
  assert.strictEqual(c({x:true}, {x:true}), 0);
  assert.strictEqual(c({x:false}, {x:false}), 0);
  assert.strictEqual(c({x:false}, {x:null}), 1);
  assert.strictEqual(c({x:null}, {x:false}), -1);
  assert.strictEqual(c({x:true}, {x:null}), 1);
  assert.strictEqual(c({x:null}, {x:true}), -1);
});

test('compare supports raw function accessors', () => {
  const c = vega.compare([d => d.x, d => d.y], ['ascending', 'descending']);
  assert.strictEqual(c({x:1,y:0}, {x:0,y:1}), 1);
  assert.strictEqual(c({x:0,y:1}, {x:1,y:0}), -1);
  assert.strictEqual(c({x:0,y:0}, {x:0,y:1}), 1);
  assert.strictEqual(c({x:0,y:1}, {x:0,y:0}), -1);
  assert.strictEqual(c({x:0,y:0}, {x:0,y:0}), 0);
  // raw functions have no field metadata
  assert.deepStrictEqual(vega.accessorFields(c), []);
});

test('compare supports custom comparator generator', () => {
  // custom comparator that reverses the default behavior
  const customComparator = (fields, orders) => {
    return (a, b) => {
      const va = fields[0](a);
      const vb = fields[0](b);
      // simple reverse comparison
      return va < vb ? 1 : va > vb ? -1 : 0;
    };
  };
  const c = vega.compare('x', 'ascending', { comparator: customComparator });
  // with custom comparator, order is reversed
  assert.strictEqual(c({x:1}, {x:0}), -1);
  assert.strictEqual(c({x:0}, {x:1}), 1);
  assert.strictEqual(c({x:1}, {x:1}), 0);
});
