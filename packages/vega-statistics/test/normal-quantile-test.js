import tape from 'tape';
import * as stats from '../index.js';

function closeTo(t, actual, expected, delta, msg) {
  t.ok(
    Math.abs(actual - expected) < delta,
    `${msg || ''} expected ${expected} +/- ${delta}, got ${actual}`
  );
}

tape('quantileNormal matches reference values across all approximation regions', t => {
  // Reference values from Python statistics.NormalDist().inv_cdf (AS241).
  // erfinv uses three polynomial regions keyed on w = -log(1 - x^2):
  // central (p > ~4.8e-4), tail (~2.8e-8 < p < ~4.8e-4), far tail (smaller p).
  const cases = [
    [0.975, 1.9599639845400536],   // central
    [0.001, -3.090232306167813],   // central
    [4e-4, -3.352794780504828],    // tail
    [1e-4, -3.71901648545568],     // tail
    [1e-6, -4.753424308822899],    // tail
    [3e-8, -5.418801167397944],    // tail, near far-tail boundary
    [1e-8, -5.61200124417479],     // far tail
    [1e-10, -6.361340902404056]    // far tail
  ];

  cases.forEach(([p, q]) => {
    closeTo(t, stats.quantileNormal(p), q, 1e-7, `p=${p}:`);
  });

  t.end();
});

tape('quantileNormal is antisymmetric about p = 0.5', t => {
  [0.4, 0.25, 0.1, 0.01, 1e-3, 1e-4, 1e-6].forEach(p => {
    const lo = stats.quantileNormal(p),
          hi = stats.quantileNormal(1 - p);
    t.ok(lo < 0 && hi > 0, `p=${p}: lower quantile negative, upper positive`);
    closeTo(t, lo, -hi, 1e-9, `p=${p}:`);
  });
  t.end();
});

tape('quantileNormal inverts cumulativeNormal across all regions', t => {
  const ps = [
    1e-10, 1e-8, 3e-8, 1e-6, 1e-4, 4e-4, 0.01, 0.1, 0.25, 0.5,
    0.75, 0.9, 0.99, 1 - 1e-4, 1 - 1e-6
  ];

  let prev = -Infinity;
  ps.forEach(p => {
    const q = stats.quantileNormal(p),
          c = stats.cumulativeNormal(q),
          tail = Math.min(p, 1 - p);
    // relative error measured against the smaller tail probability
    t.ok(Math.abs(c - p) / tail < 1e-6, `p=${p}: cdf(quantile(p)) = ${c}`);
    // quantiles increase strictly with p
    t.ok(q > prev, `p=${p}: quantile is increasing`);
    prev = q;
  });

  t.end();
});

tape('quantileNormal applies mean and standard deviation', t => {
  closeTo(t, stats.quantileNormal(0.975, 10, 2), 10 + 2 * 1.9599639845400536, 1e-9);
  t.equal(stats.quantileNormal(0.5, 7, 3), 7);
  closeTo(t, stats.quantileNormal(1e-6, -5, 0.5), -5 + 0.5 * -4.753424308822899, 1e-9);

  // round trip with matching parameters
  [1e-6, 0.2, 0.9].forEach(p => {
    const q = stats.quantileNormal(p, 100, 15);
    closeTo(t, stats.cumulativeNormal(q, 100, 15), p, 1e-6 * Math.min(p, 1 - p));
  });

  // null / undefined parameters fall back to the standard normal
  t.equal(stats.quantileNormal(0.9, null, null), stats.quantileNormal(0.9));
  t.equal(stats.quantileNormal(0.9, undefined, undefined), stats.quantileNormal(0.9));

  // out-of-domain probabilities yield NaN regardless of parameters
  t.ok(Number.isNaN(stats.quantileNormal(-0.01, 10, 2)));
  t.ok(Number.isNaN(stats.quantileNormal(1.01, 10, 2)));
  t.ok(Number.isNaN(stats.quantileNormal(NaN)));
  t.ok(Number.isNaN(stats.quantileNormal(NaN, 10, 2)));

  // endpoints map to infinite quantiles, unaffected by mean and stdev
  t.equal(stats.quantileNormal(0, 10, 2), -Infinity);
  t.equal(stats.quantileNormal(1, 10, 2), Infinity);

  t.end();
});

tape('normal distribution object exposes and updates its parameters', t => {
  const std = stats.randomNormal();
  t.equal(std.mean(), 0);
  t.equal(std.stdev(), 1);

  const dist = stats.randomNormal(10, 2);
  t.equal(dist.mean(), 10);
  t.equal(dist.stdev(), 2);
  closeTo(t, dist.icdf(0.975), 10 + 2 * 1.9599639845400536, 1e-9);
  closeTo(t, dist.cdf(10 + 2 * 1.9599639845400536), 0.975, 1e-9);
  closeTo(t, dist.pdf(10), stats.densityNormal(0) / 2, 1e-12);

  // setters return the distribution for chaining and affect all methods
  t.equal(dist.mean(-3), dist);
  t.equal(dist.stdev(4), dist);
  t.equal(dist.mean(), -3);
  t.equal(dist.stdev(), 4);
  t.equal(dist.icdf(0.5), -3);
  t.equal(dist.cdf(-3), 0.5);
  closeTo(t, dist.icdf(0.1), -3 + 4 * stats.quantileNormal(0.1), 1e-12);

  // null parameters reset to standard normal defaults
  dist.mean(null).stdev(null);
  t.equal(dist.mean(), 0);
  t.equal(dist.stdev(), 1);
  t.equal(dist.icdf(0.9), stats.quantileNormal(0.9));

  t.end();
});
