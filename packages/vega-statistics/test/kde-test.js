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

test('kde generates samples', () => {
  let kde = stats.randomKDE(samples(gaussian, 1000));
  check(0, 1, samples(kde, 1000));

  kde = stats.randomKDE(samples(stats.randomNormal(0, 5), 1000));
  check(0, 5, samples(kde, 1000));
});

test('kde approximates the pdf', () => {
  var data = samples(gaussian, 1000),
      kde = stats.randomKDE(data),
      domain = Array.from({ length: 20 }, (_, i) => -5 + 0.5 * i),
      error = domain.map(x => Math.abs(kde.pdf(x) - gaussian.pdf(x))),
      sum_err = error.reduce((a, b) => a + b, 0);

  assert.ok((sum_err / domain.length) < 0.01);
});

test('kde approximates the cdf', () => {
  var data = samples(gaussian, 1000),
      kde = stats.randomKDE(data),
      domain = Array.from({ length: 20 }, (_, i) => -5 + 0.5 * i),
      error = domain.map(x => Math.abs(kde.cdf(x) - gaussian.cdf(x))),
      sum_err = error.reduce((a, b) => a + b, 0);

  assert.ok((sum_err / domain.length) < 0.01);
});

test('kde does not support the inverse cdf', () => {
  assert.throws(() => { stats.randomKDE([1,1,1]).icdf(0.5); });
});

test('kde auto-selects positive bandwidth values', () => {
  const a = [377, 347, 347, 347, 347, 347];
  assert.ok(stats.randomKDE(a).bandwidth() > 0);
  assert.ok(stats.randomKDE(a.slice(1)).bandwidth() > 0);
  assert.ok(stats.randomKDE([-1, -1, -1]).bandwidth() > 0);
  assert.ok(stats.randomKDE([0, 0, 0]).bandwidth() > 0);
  assert.ok(stats.randomKDE([]).bandwidth() > 0);
});
