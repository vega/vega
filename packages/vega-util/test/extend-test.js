import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('extend extends objects with other object properties', () => {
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
  assert.strictEqual(o['o1_1'], 'vo1_1');
  assert.strictEqual(o['o1_2'], 'vo1_2');
  assert.strictEqual(o['o2_1'], 'vo2_1');

  // should inherit all parent properties
  assert.strictEqual(o['p1_1'], 'vp1_1');
  assert.strictEqual(o['p2_1'], 'vp2_1');
  assert.strictEqual(o ['p2_2'], 'vp2_2');

  // should override object properties
  assert.strictEqual(o['o1_1'], 'vo1_1');
  assert.strictEqual(o['p2_2'], 'vp2_2');

  // should override values from previous arguments
  assert.strictEqual(o['override_1'], 'overridden');
});
