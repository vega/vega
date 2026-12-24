import assert from 'node:assert/strict';
import { test } from 'node:test';
import { easeFunctions, functionContext } from '../index.js';

const easeFunctionNames = Object.keys(easeFunctions);

test('easing functions are registered in the function context', () => {
  assert.ok(easeFunctionNames.length > 0);
  easeFunctionNames.forEach(name => {
    assert.strictEqual(typeof functionContext[name], 'function', `${name} is registered`);
  });
});

test('easing functions fix the endpoints of the unit interval', () => {
  // the back and elastic families return -0 at the origin, so compare
  // numerically rather than with strict equality
  easeFunctionNames.forEach(name => {
    const ease = easeFunctions[name];
    assert.ok(Math.abs(ease(0)) < 1e-12, `${name}(0) is 0`);
    assert.ok(Math.abs(ease(1) - 1) < 1e-12, `${name}(1) is 1`);
  });
});

test('easeLinear is the identity', () => {
  const {easeLinear} = easeFunctions;
  assert.strictEqual(easeLinear(0.25), 0.25);
  assert.strictEqual(easeLinear(0.5), 0.5);
  assert.strictEqual(easeLinear(0.75), 0.75);
});

test('easeCubicInOut is symmetric about its midpoint', () => {
  const {easeCubicInOut} = easeFunctions;
  assert.strictEqual(easeCubicInOut(0.5), 0.5);
  assert.ok(Math.abs(easeCubicInOut(0.25) + easeCubicInOut(0.75) - 1) < 1e-12);
});
