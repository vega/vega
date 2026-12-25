import tape from 'tape';
import * as vega from '../index.js';

tape('Parameters handles parameter values', t => {
  const p = new vega.Parameters;

  // test initial state
  t.equal(p.modified('foo'), false);
  t.equal(p.modified('bar', 1), false);
  t.equal(p.modified(['foo', 'bar']), false);

  // test scalar parameter
  t.equal(p.set('foo', -1, 3), p);
  t.equal(p.modified('foo'), true);
  t.equal(p.modified('foo', -1), true);
  t.equal(p.modified('foo', null), true);
  t.equal(p.modified('foo', undefined), true);
  t.equal(p.modified('foo', 0), false);
  t.equal(p.modified('foo', 1), false);
  t.equal(p.foo, 3);

  // test array parameter
  const bar = ['a', 'b', 'c'];
  t.equal(p.set('bar', -1, bar), p);
  t.equal(p.modified('bar'), true);
  t.equal(p.modified('bar', 0), true);
  t.equal(p.modified('bar', 1), true);
  t.equal(p.modified('bar', 2), true);
  t.equal(p.modified('bar', 3), false);

  // test clear
  t.equal(p.clear(), p);
  t.equal(p.modified('foo'), false);
  t.equal(p.modified('bar'), false);
  t.equal(p.modified('bar', 0), false);
  t.equal(p.modified('bar', 1), false);
  t.equal(p.modified('bar', 2), false);

  // test array index parameter
  t.equal(p.set('bar', 1, 'd'), p);
  t.equal(p.modified('foo'), false);
  t.equal(p.modified('bar'), true);
  t.equal(p.modified('bar', 0), false);
  t.equal(p.modified('bar', 1), true);
  t.equal(p.modified('bar', 2), false);

  t.end();
});

tape('Parameters rejects disallowed output names in as parameter', t => {
  const p = new vega.Parameters;

  // cache does not collide with inherited Object.prototype keys
  t.equal(p.modified('toString'), false);

  // legitimate scalar, array, and null values (including constructor/prototype data fields) succeed
  for (const ok of ['value', 'constructor', 'prototype']) {
    p.set('as', -1, ok);
    t.equal(p.as, ok);
  }
  p.set('as', -1, ['a', null, 'b']);
  t.deepEqual(p.as, ['a', null, 'b']);
  p.set('as', 1, 'c');
  t.deepEqual(p.as, ['a', 'c', 'b']);
  p.set('as', -1, null);
  t.equal(p.as, null);

  // disallowed scalar names throw without mutating existing value
  p.set('as', -1, 'safe');
  for (const bad of ['__proto__', 'toString', 'hasOwnProperty', 'then', 'toJSON']) {
    t.throws(() => p.set('as', -1, bad), /Illegal property/);
  }
  t.equal(p.as, 'safe');

  // disallowed array elements throw without mutating existing value
  p.set('as', -1, ['x', 'y']);
  t.throws(() => p.set('as', -1, ['x', '__proto__']), /Illegal property/);
  t.throws(() => p.set('as', 1, '__proto__'), /Illegal property/);
  t.throws(() => p.set('as', 1, ['__proto__']), /Illegal property/);
  t.deepEqual(p.as, ['x', 'y']);

  // non-string objects are rejected without invoking toString
  let coerced = 0;
  const obj = { toString() { ++coerced; return '__proto__'; } };
  t.throws(() => p.set('as', -1, obj), /Illegal property/);
  t.equal(coerced, 0);

  t.end();
});
