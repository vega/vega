import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleCurve } from '../index.js';

function matches(v, x, f) {
  assert.deepStrictEqual(v, [x, f(x)]);
}

test('sampleCurve adaptively samples a linear curve', () => {
  var f = x => 2 - x,
      e = [0, 2], c;

  // constrain to start and end
  c = sampleCurve(f, e, 1, 1);
  assert.strictEqual(c.length, 2);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);

  // sample with default parameters
  c = sampleCurve(f, e, 20, 100);
  assert.ok(c.length >= 20 && c.length <= 101);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);
});

test('sampleCurve adaptively samples a quadratic curve', () => {
  var f = x => 1 + x * x,
      e = [0, 5], c;

  // constrain to start and end
  c = sampleCurve(f, e, 1, 1);
  assert.strictEqual(c.length, 2);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);

  // sample with default parameters
  c = sampleCurve(f, e, 20, 100);
  assert.ok(c.length >= 20 && c.length <= 101);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);
});

test('sampleCurve adaptively samples an exponential curve', () => {
  var f = x => Math.exp(x),
      e = [0, 5], c;

  // constrain to start and end
  c = sampleCurve(f, e, 1, 1);
  assert.strictEqual(c.length, 2);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);

  c = sampleCurve(f, e, 20, 100);
  assert.ok(c.length >= 20 && c.length <= 101);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);
});

test('sampleCurve adaptively samples a sinusoidal curve', () => {
  var f = x => Math.sin(2 * Math.PI * x),
      e = [0, 2], c;

  // constrain to start and end
  c = sampleCurve(f, e, 1, 1);
  assert.strictEqual(c.length, 2);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);

  c = sampleCurve(f, e, 20, 100);
  assert.ok(c.length >= 20 && c.length <= 101);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);
});

test('sampleCurve adaptively samples a polynomial curve', () => {
  var f = x => -2*x*x*x*x + 5*x*x*x - 4*x*x + 10*x - 5,
      e = [0, 5], c;

  // constrain to start and end
  c = sampleCurve(f, e, 1, 1);
  assert.strictEqual(c.length, 2);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);

  c = sampleCurve(f, e, 20, 100);
  assert.ok(c.length >= 20 && c.length <= 101);
  matches(c[0], e[0], f);
  matches(c[c.length-1], e[1], f);
});
