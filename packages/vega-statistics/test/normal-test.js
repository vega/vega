import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as stats from '../index.js';
var normal = stats.randomNormal;
// seeded RNG for deterministic tests
stats.setRandom(stats.randomLCG(123456789));

function closeTo(a, b, delta) {
  assert.strictEqual(Math.abs(a-b) < delta, true);
}

function check(u, s, values) {
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / values.length;
  let dev = values.reduce((a, b) => a + (b-avg)*(b-avg), 0);
  dev = dev / (values.length-1);

  // mean within 99.9% confidence interval
  closeTo(u, avg, 4*dev/Math.sqrt(values.length));
}

function samples(dist, n) {
  const a = Array(n);
  while (--n >= 0) a[n] = dist.sample();
  return a;
}

test('normal generates normal samples', () => {
  check(0, 1, samples(normal(), 1000));
  check(5, 1, samples(normal(5), 1000));
  check(1, 10, samples(normal(1, 10), 1000));
});

test('normal discards a cached sample when the random source is reset', () => {
  const previous = stats.random;
  stats.setRandom(stats.randomLCG(42));
  const first = stats.sampleNormal();
  stats.setRandom(stats.randomLCG(42));
  assert.strictEqual(stats.sampleNormal(), first);
  stats.setRandom(previous);
});

test('normal evaluates the pdf', () => {
  const n1 = normal();
  closeTo(0.40, n1.pdf(0), 1e-2);
  closeTo(0.24, n1.pdf(-1), 1e-2);
  assert.strictEqual(n1.pdf(5), n1.pdf(-5));
});

test('normal approximates the cdf', () => {
  const n1 = normal();
  // extreme values
  assert.strictEqual(0, n1.cdf(-38));
  assert.strictEqual(1, n1.cdf(38));
  closeTo(1, n1.cdf(8), 1e-5);
  // regular values
  closeTo(0.680, n1.cdf(1) - n1.cdf(-1), 1e-2);
  closeTo(0.950, n1.cdf(2) - n1.cdf(-2), 1e-2);
  closeTo(0.997, n1.cdf(3) - n1.cdf(-3), 1e-2);
});

test('normal approximates the inverse cdf', () => {
  const n1 = normal();
  // out of domain inputs
  assert.ok(Number.isNaN(n1.icdf(-1)));
  assert.ok(Number.isNaN(n1.icdf(2)));
  assert.strictEqual(n1.icdf(0), -Infinity);
  assert.strictEqual(n1.icdf(1), Infinity);
  // regular values
  assert.strictEqual(0, n1.icdf(0.5));
  closeTo(1, n1.icdf(n1.cdf(1)), 1e-3);
  closeTo(-1, n1.icdf(n1.cdf(-1)), 1e-3);
});

test('cumulativeNormal matches R output', () => {
  var v = [-3, -2, -1, 0, 1, 2, 3],
      R = [0.001349898, 0.022750132, 0.158655254, 0.500000000, 0.841344746, 0.977249868, 0.998650102];

  v.map(x => stats.cumulativeNormal(x))
   .forEach((x, i) => closeTo(x, R[i], 1e-3));
});

test('densityNormal matches R output', () => {
  var v = [-3, -2, -1, 0, 1, 2, 3],
      R = [0.004431848, 0.053990967, 0.241970725, 0.398942280, 0.241970725, 0.053990967, 0.004431848];

  v.map(x => stats.densityNormal(x))
   .forEach((x, i) => closeTo(x, R[i], 1e-3));
});

test('quantileNormal matches R output', () => {
  var p = [0.95, 0.9, 0.75, 0.5, 0.25, 0.1, 0.05],
      R = [1.6448536, 1.2815516, 0.6744898, 0.0000000, -0.6744898, -1.2815516, -1.6448536];

  p.map(x => stats.quantileNormal(x))
   .forEach((x, i) => closeTo(x, R[i], 1e-3));
});
