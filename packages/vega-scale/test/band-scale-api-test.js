import tape from 'tape';
import { scale } from '../index.js';

const band = scale('band');
const point = scale('point');

// map every domain value to its scaled position
const positions = s => s.domain().map(d => s(d));

tape('band scale lays out bands according to padding and align', t => {
  const s = band().domain(['a', 'b', 'c']).range([0, 120]);
  t.deepEqual(positions(s), [0, 40, 80]);
  t.equal(s.step(), 40);
  t.equal(s.bandwidth(), 40);

  // inner padding shrinks bands but keeps the outer edges flush
  s.paddingInner(0.5);
  t.deepEqual(positions(s), [0, 48, 96]);
  t.equal(s.step(), 48);
  t.equal(s.bandwidth(), 24);
  t.equal(s.paddingInner(), 0.5);
  t.equal(s.paddingOuter(), 0);

  // outer padding reserves space at both ends, centered by default
  s.paddingInner(0).paddingOuter(0.5);
  t.deepEqual(positions(s), [15, 45, 75]);
  t.equal(s.step(), 30);
  t.equal(s.bandwidth(), 30);

  // align distributes the outer padding between the two ends
  t.equal(s.align(), 0.5);
  t.deepEqual(positions(s.align(0)), [0, 30, 60]);
  t.deepEqual(positions(s.align(1)), [30, 60, 90]);

  // padding sets inner and outer padding together, reads back inner padding
  s.align(0.5).padding(0.2);
  t.equal(s.paddingInner(), 0.2);
  t.equal(s.paddingOuter(), 0.2);
  t.equal(s.padding(), 0.2);
  t.equal(s.step(), 37.5);
  t.equal(s.bandwidth(), 30);
  t.deepEqual(positions(s), [7.5, 45, 82.5]);

  t.end();
});

tape('band scale caps inner padding at 1 and clamps align to [0, 1]', t => {
  const s = band().domain(['a', 'b']).range([0, 100]);

  // as in d3-scale, inner padding is capped at 1 (zero-width bands)
  t.equal(s.paddingInner(2).paddingInner(), 1);
  t.equal(s.bandwidth(), 0);
  t.equal(s.paddingInner(0).padding(5).paddingInner(), 1);

  t.equal(s.align(5).align(), 1);
  t.equal(s.align(-2).align(), 0);

  t.end();
});

tape('band scale rounding snaps step, offset and bandwidth to integers', t => {
  const s = band().domain(['a', 'b', 'c']).range([0, 100]);
  t.equal(s.round(), false);
  t.equal(s.step(), 100 / 3);

  s.round(true);
  t.equal(s.round(), true);
  t.equal(s.step(), 33);
  t.equal(s.bandwidth(), 33);
  // the leftover pixel is split by align, then rounded
  t.deepEqual(positions(s), [1, 34, 67]);

  // rangeRound sets the range and enables rounding in one call
  const r = band().domain(['a', 'b', 'c']).rangeRound([0, 100]);
  t.equal(r.round(), true);
  t.deepEqual(r.range(), [0, 100]);
  t.deepEqual(positions(r), positions(s));
  t.equal(r.bandwidth(), 33);

  // turning rounding off restores fractional layout
  t.deepEqual(positions(s.round(false)), [0, 100 / 3, 200 / 3]);

  t.end();
});

tape('band scale with a descending range assigns bands in reverse order', t => {
  const s = band().domain(['a', 'b', 'c']).range([120, 0]);

  t.deepEqual(s.range(), [120, 0]);
  t.deepEqual(positions(s), [80, 40, 0]);
  t.equal(s.bandwidth(), 40);

  // inner padding keeps the first domain value at the top of the range
  s.paddingInner(0.5);
  t.deepEqual(positions(s), [96, 48, 0]);
  t.equal(s.bandwidth(), 24);

  t.end();
});

tape('band scale with an empty domain spans the full range', t => {
  const s = band().domain([]).range([0, 120]);

  // no division by zero: a single step covers the whole range
  t.equal(s.step(), 120);
  t.equal(s.bandwidth(), 120);
  t.equal(s.paddingInner(0.25).bandwidth(), 90);

  t.equal(s('a'), undefined);
  t.equal(s.invert(10), undefined);
  t.equal(s.invertRange([0, 120]), undefined);

  t.end();
});

tape('band.copy preserves configuration and is independent of the source', t => {
  const s = band()
    .domain(['a', 'b', 'c'])
    .range([0, 120])
    .paddingInner(0.25)
    .paddingOuter(0.5)
    .align(0.25)
    .round(true);

  const c = s.copy();
  t.notEqual(c, s);
  t.deepEqual(c.domain(), ['a', 'b', 'c']);
  t.deepEqual(c.range(), [0, 120]);
  t.equal(c.paddingInner(), 0.25);
  t.equal(c.paddingOuter(), 0.5);
  t.equal(c.align(), 0.25);
  t.equal(c.round(), true);
  t.deepEqual(positions(c), positions(s));
  t.equal(c.bandwidth(), s.bandwidth());
  t.equal(c.step(), s.step());

  // modifying the copy leaves the source untouched
  c.domain(['x']).range([0, 10]).paddingInner(0).round(false);
  t.deepEqual(s.domain(), ['a', 'b', 'c']);
  t.deepEqual(s.range(), [0, 120]);
  t.equal(s.paddingInner(), 0.25);
  t.equal(s.round(), true);
  t.deepEqual(positions(s), [8, 40, 72]);

  t.end();
});

tape('band.invertRange handles swapped endpoints and outer padding', t => {
  // bands at [0, 30], [30, 60], [60, 90]; outer padding fills [90, 120]
  const s = band().domain(['a', 'b', 'c']).range([0, 120])
    .paddingOuter(0.5).align(0);

  t.deepEqual(s.invertRange([10, 70]), ['a', 'b', 'c']);
  t.deepEqual(s.invertRange([70, 10]), ['a', 'b', 'c']);
  t.deepEqual(s.invertRange([65, 35]), ['b', 'c']);

  // the trailing outer padding does not map to the last band
  t.deepEqual(s.invertRange([85, 110]), ['c']);
  t.equal(s.invertRange([95, 110]), undefined);
  t.equal(s.invert(100), undefined);
  t.equal(s.invert(89), 'c');

  // with align 1 the padding moves to the start of the range
  s.align(1);
  t.equal(s.invertRange([5, 20]), undefined);
  t.equal(s.invertRange([20, 5]), undefined);
  t.deepEqual(s.invertRange([5, 40]), ['a']);
  t.equal(s.invert(15), undefined);
  t.equal(s.invert(31), 'a');

  t.end();
});

tape('point scale positions points and exposes padding as outer padding', t => {
  const p = point().domain(['a', 'b', 'c']).range([0, 100]);

  t.deepEqual(positions(p), [0, 50, 100]);
  t.equal(p.bandwidth(), 0);
  t.equal(p.step(), 50);
  t.equal(p.paddingInner, undefined);
  t.equal(p.padding(), 0);

  p.padding(0.5);
  t.equal(p.padding(), 0.5);
  t.equal(p.paddingOuter(), 0.5);
  t.equal(p.step(), 100 / 3);
  t.deepEqual(positions(p).map(Math.round), [17, 50, 83]);

  // only exact point positions invert
  p.padding(0);
  t.equal(p.invert(50), 'b');
  t.equal(p.invert(49), undefined);
  t.deepEqual(p.invertRange([10, 60]), ['b']);

  // a single point is centered within the range
  t.deepEqual(positions(point().domain(['a']).range([0, 100])), [50]);
  t.deepEqual(positions(point().domain(['a']).range([0, 100]).align(0)), [0]);

  t.end();
});

tape('point.copy returns an independent point scale', t => {
  const p = point().domain(['a', 'b', 'c']).range([0, 120]).padding(0.5);
  const c = p.copy();

  t.equal(c.paddingInner, undefined);
  t.equal(c.padding(), 0.5);
  // padding is an alias for outer padding
  t.equal(c.padding(0.25).paddingOuter(), 0.25);
  t.equal(c.paddingOuter(0.5).padding(), 0.5);
  t.equal(c.bandwidth(), 0);
  t.deepEqual(positions(c), positions(p));

  c.padding(0);
  t.deepEqual(positions(c), [0, 60, 120]);
  t.equal(p.padding(), 0.5);
  t.deepEqual(positions(p), [20, 60, 100]);

  t.end();
});
