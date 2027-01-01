import tape from 'tape';
import vm from 'node:vm';
import {isPlainData, isPrototypeOrBuiltin} from '../build/index.js';

tape('isPrototypeOrBuiltin recognizes functions, prototypes and built-in namespaces', t => {
  class Row {}
  const shared = [
    () => {}, Object, Row, Object.prototype, Array.prototype, Function.prototype, Row.prototype,
    Object.getPrototypeOf(Uint8Array.prototype),
    JSON, Math, Reflect, vm.runInNewContext('Object.prototype'), vm.runInNewContext('Array.prototype'),
    vm.runInNewContext('Array'), vm.runInNewContext('Math')
  ];
  for (const value of shared) t.true(isPrototypeOrBuiltin(value));

  const throwingCtor = {};
  let ctorReads = 0;
  Object.defineProperty(throwingCtor, 'constructor', {
    get() { ++ctorReads; throw new Error('getter must not run'); }
  });

  const data = [
    {}, [], new Row(), Object.create(null), new Date(), {constructor: 'a'}, {prototype: {}},
    throwingCtor, null, undefined, 0, 'a', true
  ];
  for (const value of data) t.false(isPrototypeOrBuiltin(value));
  t.equal(ctorReads, 0, 'does not invoke own constructor getter');
  t.end();
});

tape('isPlainData recognizes primitives, plain objects, and plain arrays across realms', t => {
  class Custom {}
  class SubArray extends Array {}
  for (const value of [
    null, undefined, 0, 'a', true, {}, [], Object.create(null),
    vm.runInNewContext('({a: 1})'), vm.runInNewContext('[1, 2]')
  ]) {
    t.true(isPlainData(value));
  }
  for (const value of [
    () => {}, Object.prototype, Array.prototype, Math, JSON, Custom.prototype,
    new Custom(), new SubArray(), new Date(), new Map(), Object.create(Array.prototype)
  ]) {
    t.false(isPlainData(value));
  }
  t.end();
});
