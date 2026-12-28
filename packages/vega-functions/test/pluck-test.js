import tape from 'tape';
import { functionContext, pluck } from '../index.js';
import {nodeLike, windowLike} from '../../../test/fixtures/dom.js';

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

tape('pluck rejects DOM and window values in field paths', t => {
  const doc = nodeLike(9, 'doc-marker');
  const event = {
    type: 'mousemove',
    clientX: 42,
    view: windowLike('win-marker'),
    target: nodeLike(1, 'el-marker')
  };
  const cases = [
    ['window step blocked', event, 'view.MARKER', undefined],
    ['array form blocked', [event], 'view.MARKER', [undefined]],
    ['node step blocked', event, 'target.MARKER', undefined],
    ['function value blocked', {fn: () => 1}, 'fn', undefined],
    ['DOM node root blocked', doc, 'MARKER', undefined],
    ['ordinary event field', event, 'clientX', 42],
    ['bracketed nested value', {nested: {value: 12}}, 'nested["value"]', 12],
    ['array of nested values', [{nested: {value: 21}}, {nested: {value: 34}}], 'nested.value', [21, 34]],
    ['own field named constructor', {constructor: 'customer-field'}, 'constructor', 'customer-field'],
    ['datum with nodeType/nodeName', {nodeType: 2, nodeName: 'router-7', weight: 5}, 'weight', 5]
  ];
  for (const [label, input, path, expected] of cases) {
    t.deepEqual(pluck(input, path), expected, label);
  }
  t.end();
});
