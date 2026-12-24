import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomInteger } from '../index.js';
var integer = { randomInteger }.randomInteger;

test('integer generates random values', () => {
  let s = integer(10).sample();
  assert.ok(0 <= s && s < 10);
  assert.strictEqual(s, ~~s);

  s = integer(5, 10).sample();
  assert.ok(5 <= s && s < 10);
  assert.strictEqual(s, ~~s);
});

test('integer evaluates the pdf', () => {
  const n1 = integer(0, 5);
  assert.strictEqual(n1.pdf(-1), 0.0);
  assert.strictEqual(n1.pdf(5), 0.0);
  assert.strictEqual(n1.pdf(0), 0.2);
  assert.strictEqual(n1.pdf(1), 0.2);
  assert.strictEqual(n1.pdf(2), 0.2);
  assert.strictEqual(n1.pdf(3), 0.2);
  assert.strictEqual(n1.pdf(4), 0.2);
});

test('integer evaluates the cdf', () => {
  const n1 = integer(0, 5);
  assert.strictEqual(n1.cdf(-1), 0.0);
  assert.strictEqual(n1.cdf(0), 0.2);
  assert.strictEqual(n1.cdf(1), 0.4);
  assert.strictEqual(n1.cdf(2), 0.6);
  assert.strictEqual(n1.cdf(3), 0.8);
  assert.strictEqual(n1.cdf(4), 1.0);
  assert.strictEqual(n1.cdf(5), 1.0);
});

test('integer evaluates the inverse cdf', () => {
  const n1 = integer(0, 5);
  // extreme values
  assert.ok(Number.isNaN(n1.icdf(-1)));
  assert.ok(Number.isNaN(n1.icdf(2)));
  // in range values
  assert.strictEqual(n1.icdf(0), -1);
  assert.strictEqual(n1.icdf(0.2), 0);
  assert.strictEqual(n1.icdf(0.4), 1);
  assert.strictEqual(n1.icdf(0.6), 2);
  assert.strictEqual(n1.icdf(0.8), 3);
  assert.strictEqual(n1.icdf(1.0), 4);
  assert.strictEqual(n1.icdf(0.1), 0);
  assert.strictEqual(n1.icdf(0.5), 2);
  assert.strictEqual(n1.icdf(0.9), 4);
});

test('integer inverse cdf inverts the cdf despite floating point error', () => {
  const n1 = integer(0, 25);
  // 0.28 * 25 === 7.000000000000001
  assert.strictEqual(n1.icdf(n1.cdf(6)), 6);
  for (let x = 0; x < 25; ++x) assert.strictEqual(n1.icdf(n1.cdf(x)), x);
});
