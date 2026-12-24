import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as stats from '../index.js';
var gaussian = stats.randomNormal();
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

test('mixture generates samples', () => {
  const dists = [
    stats.randomNormal(),
    stats.randomNormal()
  ];
  let mix = stats.randomMixture(dists);
  check(0, 1, samples(mix, 1000));

  mix = stats.randomMixture(dists, [2, 1]);
  check(0, 1, samples(mix, 1000));

  mix = stats.randomMixture([
    stats.randomNormal(),
    stats.randomUniform()
  ], [1, 0]);
  check(0, 1, samples(mix, 1000));
});

test('mixture evaluates the pdf', () => {
  var mix = stats.randomMixture([stats.randomNormal(), stats.randomNormal()]),
      domain = Array.from({ length: 20 }, (_, i) => -5 + 0.5 * i),
      error = domain.reduce((sum, x) => sum + Math.abs(mix.pdf(x) - gaussian.pdf(x)), 0);

  assert.ok((error / domain.length) < 0.01);
});

test('mixture approximates the cdf', () => {
  var mix = stats.randomMixture([stats.randomNormal(), stats.randomNormal()]),
      domain = Array.from({ length: 20 }, (_, i) => -5 + 0.5 * i),
      error = domain.reduce((sum, x) => sum + Math.abs(mix.cdf(x) - gaussian.cdf(x)), 0);

  assert.ok((error / domain.length) < 0.01);
});

test('mixture does not support the inverse cdf', () => {
  const mix = stats.randomMixture([
    stats.randomNormal(),
    stats.randomUniform(-1, 1)
  ]);
  assert.throws(() => { mix.icdf(0.5); });
});
