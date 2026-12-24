import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUniform } from '../index.js';
var uniform = { randomUniform }.randomUniform;

test('uniform generates random values', () => {
  let s = uniform().sample();
  assert.ok(s >= 0 && s < 1);

  s = uniform(10).sample();
  assert.ok(s >= 0 && s < 10);

  s = uniform(5, 10).sample();
  assert.ok(s >= 5 && s < 10);
});

test('uniform evaluates the pdf', () => {
  const n1 = uniform(-1, 1);
  assert.strictEqual(n1.pdf(-2), 0.0);
  assert.strictEqual(n1.pdf(2), 0.0);
  assert.strictEqual(n1.pdf(0), 0.5);
  assert.strictEqual(n1.pdf(-0.5), n1.pdf(0.5));
  assert.strictEqual(n1.pdf(-1), n1.pdf(1));
});

test('uniform evaluates the cdf', () => {
  const n1 = uniform(-1, 1);
  // extreme values
  assert.strictEqual(n1.cdf(-2), 0);
  assert.strictEqual(n1.cdf(2), 1);
  // in range values
  assert.strictEqual(n1.cdf(0), 0.50);
  assert.strictEqual(n1.cdf(-0.5), 0.25);
  assert.strictEqual(n1.cdf(0.5), 0.75);
});

test('uniform evaluates the inverse cdf', () => {
  const n1 = uniform(-1, 1);
  // extreme values
  assert.ok(Number.isNaN(n1.icdf(-2)));
  assert.ok(Number.isNaN(n1.icdf(2)));
  assert.strictEqual(n1.icdf(0), -1);
  assert.strictEqual(n1.icdf(1), 1);
  // in range values
  assert.strictEqual(n1.icdf(0.5), 0);
  assert.strictEqual(n1.icdf(0.25), -0.5);
  assert.strictEqual(n1.icdf(0.75), 0.5);
});
