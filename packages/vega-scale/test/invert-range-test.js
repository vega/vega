import tape from 'tape';
import { scale } from '../index.js';

// Discretizing scales map to a discrete set of range values. Their
// invertRange (used to invert brushes over e.g. legends) selects all
// range values inside the given extent and returns the domain extent
// spanned by the corresponding buckets.

tape('quantize.invertRange maps a range extent to bucket domain extents', t => {
  // buckets: [0, 25) -> 10, [25, 50) -> 20, [50, 75) -> 30, [75, 100] -> 40
  const s = scale('quantize')().domain([0, 100]).range([10, 20, 30, 40]);

  t.deepEqual(s.invertRange([15, 35]), [25, 75]);
  t.deepEqual(s.invertRange([20, 20]), [25, 50]);
  t.deepEqual(s.invertRange([0, 100]), [0, 100]);
  t.deepEqual(s.invertRange([35, 100]), [75, 100]);

  // endpoints may be given in either order
  t.deepEqual(s.invertRange([35, 15]), [25, 75]);

  // extents that contain no range value do not match any bucket
  t.equal(s.invertRange([21, 29]), undefined);
  t.equal(s.invertRange([0, 5]), undefined);
  t.equal(s.invertRange([45, 50]), undefined);
  t.equal(s.invertRange([NaN, 20]), undefined);

  t.end();
});

tape('quantize.invertRange supports descending range values', t => {
  // e.g., a vertical legend where the first bucket is drawn at the bottom
  const s = scale('quantize')().domain([0, 100]).range([40, 30, 20, 10]);

  t.deepEqual(s.invertRange([15, 35]), [25, 75]);
  t.deepEqual(s.invertRange([35, 15]), [25, 75]);
  t.deepEqual(s.invertRange([0, 15]), [75, 100]);

  t.end();
});

tape('quantile.invertRange spans quantile thresholds and domain extremes', t => {
  const s = scale('quantile')()
    .domain([1, 2, 3, 4, 5, 6, 7, 8, 9])
    .range([0, 1, 2]);
  const [q1, q2] = s.quantiles();

  t.deepEqual(s.invertRange([1, 1]), [q1, q2]);
  t.deepEqual(s.invertRange([0, 1]), [1, q2]);
  t.deepEqual(s.invertRange([1, 2]), [q1, 9]);
  t.deepEqual(s.invertRange([0, 2]), [1, 9]);
  t.deepEqual(s.invertRange([2, 0]), [1, 9]);
  t.equal(s.invertRange([3, 4]), undefined);

  t.end();
});

tape('threshold.invertRange maps a range extent to bounded bucket domain extents', t => {
  // buckets: (-inf, 10) -> 0, [10, 20) -> 1, [20, 30) -> 2, [30, +inf) -> 3
  const s = scale('threshold')().domain([10, 20, 30]).range([0, 1, 2, 3]);

  t.deepEqual(s.invertRange([1, 1]), [10, 20]);
  t.deepEqual(s.invertRange([2, 2]), [20, 30]);
  t.deepEqual(s.invertRange([1, 2]), [10, 30]);
  t.deepEqual(s.invertRange([2, 1]), [10, 30]);
  t.equal(s.invertRange([4, 5]), undefined);

  // descending range values
  const d = scale('threshold')().domain([10, 20]).range([300, 200, 100]);
  t.deepEqual(d.invertRange([150, 250]), [10, 20]);
  t.equal(d.invertRange([110, 190]), undefined);

  t.end();
});
