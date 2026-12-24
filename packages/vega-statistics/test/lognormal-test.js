import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as stats from '../index.js';
function closeTo(a, b, delta) {
  assert.strictEqual(Math.abs(a-b) < delta, true);
}

test('cumulativeLogNormal matches R output', () => {
  var v = [0.125, 0.25, 0.5, 1, 2, 4, 16],
      R = [0.01878839, 0.08282852, 0.24410860, 0.50000000, 0.75589140, 0.91717148, 0.99721938];

  v.map(x => stats.cumulativeLogNormal(x))
   .forEach((x, i) => closeTo(x, R[i], 1e-3));
});

test('cumulativeLogNormal is zero for non-positive values', () => {
  // R: plnorm(c(-1, -0.5, 0)) is 0 for any meanlog and sdlog
  [-1, -0.5, -1e-300, 0, -Infinity].forEach(x => {
    assert.strictEqual(stats.cumulativeLogNormal(x), 0);
    assert.strictEqual(stats.cumulativeLogNormal(x, 2, 0.5), 0);
    assert.strictEqual(stats.randomLogNormal(1, 3).cdf(x), 0);
  });
  assert.ok(Number.isNaN(stats.cumulativeLogNormal(NaN)));
});

test('densityLogNormal matches R output', () => {
  var v = [0.125, 0.25, 0.5, 1, 2, 4, 16],
      R = [0.3673149759, 0.6104553042, 0.6274960771, 0.3989422804, 0.1568740193, 0.0381534565, 0.0005339804];

  v.map(x => stats.densityLogNormal(x))
   .forEach((x, i) => closeTo(x, R[i], 1e-3));
});

test('quantileLogNormal matches R output', () => {
  var p = [0.95, 0.9, 0.75, 0.5, 0.25, 0.1, 0.05],
      R = [5.1802516, 3.6022245, 1.9630311, 1.0000000, 0.5094163, 0.2776062, 0.1930408];

  p.map(x => stats.quantileLogNormal(x))
   .forEach((x, i) => closeTo(x, R[i], 1e-3));
});
