import tape from 'tape';
import * as vega from '../build/index.js';

tape('extend extends objects with other object properties', t => {
  var grandparent = {p2_1: 'vp2_1', p2_2: 'vp2_2'},
      parent = Object.create(grandparent),
      object1 = Object.create(parent),
      object2 = {o2_1: 'vo2_1', override_1: 'overridden'};

  object1.o1_1 = 'vo1_1';
  object1.o1_2 = 'vo1_2';
  object1.override_1 = 'x';
  parent.p1_1 = 'vp1_1';
  const o = vega.extend({c1: 'vc1', p2_2: 'x', o1_1: 'y'}, object1, object2);

  // should inherit all direct properties
  t.equal(o['o1_1'], 'vo1_1');
  t.equal(o['o1_2'], 'vo1_2');
  t.equal(o['o2_1'], 'vo2_1');

  // should inherit all parent properties
  t.equal(o['p1_1'], 'vp1_1');
  t.equal(o['p2_1'], 'vp2_1');
  t.equal(o ['p2_2'], 'vp2_2');

  // should override object properties
  t.equal(o['o1_1'], 'vo1_1');
  t.equal(o['p2_2'], 'vp2_2');

  // should override values from previous arguments
  t.equal(o['override_1'], 'overridden');

  t.end();
});

tape('extend ignores __proto__ while preserving constructor and prototype data keys', t => {
  const target = {a: 1};
  const src = JSON.parse('{"__proto__":{"x":1},"constructor":2,"prototype":3,"b":4}');
  const out = vega.extend(target, src);

  t.equal(out, target);
  t.equal(out.a, 1);
  t.equal(out.b, 4);
  t.equal(Object.getPrototypeOf(out), Object.prototype);
  t.equal(Object.hasOwn(out, '__proto__'), false);
  t.equal(Object.hasOwn(out, 'constructor'), true);
  t.equal(out.constructor, 2);
  t.equal(Object.hasOwn(out, 'prototype'), true);
  t.equal(out.prototype, 3);
  t.equal(out.x, undefined);

  t.end();
});
