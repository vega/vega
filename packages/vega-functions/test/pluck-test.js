import tape from 'tape';
import { functionContext, pluck } from '../index.js';

tape('pluck plucks values from an array', t => {
  const data = [
    { foo: 1, bar: { baz: 'a' }},
    { foo: 2, bar: { baz: 'b' }},
    { foo: 3, bar: { baz: 'c' }}
  ];
  t.deepEqual(pluck(data, 'foo'), [1, 2, 3]);
  t.deepEqual(pluck(data, 'bar.baz'), ['a', 'b', 'c']);
  t.deepEqual(pluck(data, 'bop'), [undefined, undefined, undefined]);

  // own array methods and Object.prototype field names are ignored
  let called = 0;
  const spy = () => { ++called; return []; };
  const tampered = Object.assign([{ toString: 7 }, { toString: 8 }], { map: spy });
  t.deepEqual(pluck(tampered, 'toString'), [7, 8]);

  const pts = Object.assign([[0, 0], [10, 10]], { reduce: spy, [Symbol.iterator]: spy });
  t.equal(functionContext.lassoPath(pts), 'M 0,0  Z');
  t.equal(functionContext.lassoAppend(pts, 20, 20).length, 3);
  t.equal(called, 0);
  t.end();
});