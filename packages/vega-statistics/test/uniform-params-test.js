import tape from 'tape';
import * as stats from '../index.js';

// Run fn with the shared random source replaced by a constant generator.
function withRandom(value, fn) {
  const previous = stats.random;
  stats.setRandom(() => value);
  try {
    fn();
  } finally {
    stats.setRandom(previous);
  }
}

tape('uniform functions default to the unit interval', t => {
  withRandom(0.25, () => {
    t.equal(stats.sampleUniform(), 0.25);
  });
  t.equal(stats.densityUniform(0.5), 1);
  t.equal(stats.densityUniform(-0.1), 0);
  t.equal(stats.densityUniform(1.1), 0);
  t.equal(stats.cumulativeUniform(0.25), 0.25);
  t.equal(stats.cumulativeUniform(-1), 0);
  t.equal(stats.cumulativeUniform(2), 1);
  t.equal(stats.quantileUniform(0.25), 0.25);
  t.ok(Number.isNaN(stats.quantileUniform(1.5)));
  t.end();
});

tape('uniform functions treat a single bound as the maximum', t => {
  withRandom(0.25, () => {
    t.equal(stats.sampleUniform(10), 2.5);
  });
  t.equal(stats.densityUniform(5, 10), 0.1);
  t.equal(stats.densityUniform(-1, 10), 0);
  t.equal(stats.densityUniform(11, 10), 0);
  t.equal(stats.cumulativeUniform(2.5, 10), 0.25);
  t.equal(stats.cumulativeUniform(-1, 10), 0);
  t.equal(stats.cumulativeUniform(11, 10), 1);
  t.equal(stats.quantileUniform(0.25, 10), 2.5);
  t.ok(Number.isNaN(stats.quantileUniform(-0.5, 10)));
  t.end();
});

tape('uniform functions use explicit min and max bounds', t => {
  withRandom(0.25, () => {
    t.equal(stats.sampleUniform(2, 6), 3);
  });
  withRandom(0, () => {
    t.equal(stats.sampleUniform(2, 6), 2);
  });
  // density is constant over the half-open interval [min, max)
  t.equal(stats.densityUniform(2, 2, 6), 0.25);
  t.equal(stats.densityUniform(4, 2, 6), 0.25);
  t.equal(stats.densityUniform(1.99, 2, 6), 0);
  t.equal(stats.cumulativeUniform(2, 2, 6), 0);
  t.equal(stats.cumulativeUniform(6, 2, 6), 1);
  t.equal(stats.cumulativeUniform(5, 2, 6), 0.75);
  t.equal(stats.quantileUniform(0, 2, 6), 2);
  t.equal(stats.quantileUniform(1, 2, 6), 6);
  t.ok(Number.isNaN(stats.quantileUniform(NaN, 2, 6)));
  t.end();
});

tape('uniform distribution object exposes and updates its bounds', t => {
  const unit = stats.randomUniform();
  t.equal(unit.min(), 0);
  t.equal(unit.max(), 1);

  const single = stats.randomUniform(10);
  t.equal(single.min(), 0);
  t.equal(single.max(), 10);

  const dist = stats.randomUniform(2, 6);
  t.equal(dist.min(), 2);
  t.equal(dist.max(), 6);

  // setters return the distribution for chaining and affect all methods
  t.equal(dist.min(10), dist);
  t.equal(dist.max(20), dist);
  t.equal(dist.min(), 10);
  t.equal(dist.max(), 20);
  t.equal(dist.pdf(15), 0.1);
  t.equal(dist.pdf(5), 0);
  t.equal(dist.cdf(12.5), 0.25);
  t.equal(dist.icdf(0.5), 15);
  withRandom(0.5, () => {
    t.equal(dist.sample(), 15);
  });

  // null bounds reset to the unit interval
  dist.min(null).max(null);
  t.equal(dist.min(), 0);
  t.equal(dist.max(), 1);
  t.equal(dist.icdf(0.25), 0.25);
  t.end();
});
