import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {crossfilter as CrossFilter, resolvefilter as ResolveFilter} from '../index.js';
import {collect as Collect} from 'vega-transforms';

const byNumber = (a, b) => a - b;

// Build a crossfilter over the given fields, plus one ResolveFilter view
// that applies every filter (ignore 0) and one view per dimension that
// ignores only that dimension (the usual "linked histogram" setup).
function setup(fields, ranges) {
  const df = new Dataflow(),
        queries = ranges.map(r => df.add(r)),
        source = df.add(Collect),
        cf = df.add(CrossFilter, {
          fields: fields.map(f => field(f)),
          query: queries,
          pulse: source
        }),
        views = {};

  [0, ...fields.map((f, i) => 1 << i)].forEach(ignore => {
    const rf = df.add(ResolveFilter, {ignore, filter: cf, pulse: cf});
    views[ignore] = df.add(Collect, {pulse: rf});
  });

  return {df, fields, queries, source, cf, views};
}

// Brute-force expectation: ids of tuples whose value lies in the half-open
// range [lo, hi) for every dimension not flagged in the ignore mask.
function expected(data, fields, ranges, ignore) {
  return data
    .filter(d => fields.every((f, i) =>
      (ignore & (1 << i)) || (ranges[i][0] <= d[f] && d[f] < ranges[i][1])))
    .map(d => d.id)
    .sort(byNumber);
}

// Ids are kept with duplicates so that double-adds are detected.
const ids = tuples => tuples.map(d => d.id).sort(byNumber);

function check(t, xf, data, ranges, label) {
  for (const key in xf.views) {
    const ignore = +key;
    t.deepEqual(
      ids(xf.views[key].value),
      expected(data, xf.fields, ranges, ignore),
      `${label} [ignore=${ignore}]`
    );
  }
}

function makeData(xs, ys, zs) {
  return xs.map((x, id) => {
    const d = {id, x, y: ys[id]};
    if (zs) d.z = zs[id];
    return d;
  });
}

tape('Crossfilter single-query updates expand and shrink either end of a range', t => {
  const data = makeData(
    [5, 1, 7, 3, 3, 9, 0, 6, 4, 8, 2, 5],
    [2, 8, 4, 9, 1, 3, 6, 0, 7, 5, 2, 4]
  );
  const ranges = [[3, 7], [2, 9]],
        xf = setup(['x', 'y'], ranges),
        [qx, qy] = xf.queries;

  xf.df.pulse(xf.source, changeset().insert(data)).run();
  check(t, xf, data, ranges, 'initial');

  const steps = [
    [qx, 0, [1, 7], 'x: expand lower bound'],
    [qx, 0, [4, 7], 'x: shrink lower bound'],
    [qx, 0, [4, 9], 'x: expand upper bound'],
    [qx, 0, [4, 6], 'x: shrink upper bound'],
    [qx, 0, [5, 8], 'x: shift right'],
    [qx, 0, [2, 6], 'x: shift left'],
    [qx, 0, [8, 10], 'x: jump to disjoint higher range'],
    [qx, 0, [0, 3], 'x: jump to disjoint lower range'],
    [qx, 0, [3, 3], 'x: empty range'],
    [qx, 0, [0, 10], 'x: full range'],
    [qy, 1, [4, 9], 'y: shrink lower bound'],
    [qy, 1, [4, 6], 'y: shrink upper bound'],
    [qy, 1, [0, 6], 'y: expand lower bound'],
    [qy, 1, [0, 10], 'y: expand upper bound']
  ];

  for (const [op, dim, range, label] of steps) {
    ranges[dim] = range;
    xf.df.update(op, range).run();
    check(t, xf, data, ranges, label);
  }

  t.end();
});

tape('Crossfilter multi-query updates toggle each tuple once per pulse', t => {
  const data = makeData(
    [1, 0, 3, 7, 1, 5, 9, 4, 6, 2, 8, 3],
    [3, 2, 5, 1, 1, 9, 4, 6, 0, 7, 5, 8],
    [4, 5, 6, 3, 2, 7, 5, 9, 4, 1, 3, 6]
  );
  const ranges = [[2, 8], [2, 8], [2, 8]],
        xf = setup(['x', 'y', 'z'], ranges);

  xf.df.pulse(xf.source, changeset().insert(data)).run();
  check(t, xf, data, ranges, 'initial');

  const steps = [
    // e.g., id 0 (x=1, y=3) enters x and leaves y in the same pulse
    [{0: [0, 8], 1: [4, 8]}, 'x expands lower, y shrinks lower'],
    [{0: [0, 5], 1: [4, 10], 2: [0, 10]}, 'x shrinks upper, y expands upper, z expands both'],
    // e.g., id 2 (x=3, y=5) leaves both x and y in the same pulse
    [{0: [6, 10], 1: [0, 3]}, 'x and y jump to disjoint ranges'],
    [{1: [1, 9], 2: [3, 6]}, 'y expands both, z shrinks both'],
    [{0: [0, 10], 1: [0, 10], 2: [0, 10]}, 'all full range']
  ];

  for (const [updates, label] of steps) {
    for (const dim in updates) {
      ranges[dim] = updates[dim];
      xf.df.update(xf.queries[dim], updates[dim]);
    }
    xf.df.run();
    check(t, xf, data, ranges, label);
  }

  t.end();
});

tape('Crossfilter keeps indices consistent after removing tuples', t => {
  const data = makeData(
    [5, 1, 7, 3, 3, 9, 0, 6, 4, 8, 2, 5],
    [2, 8, 4, 9, 1, 3, 6, 0, 7, 5, 2, 4]
  );
  const ranges = [[2, 8], [2, 8]],
        xf = setup(['x', 'y'], ranges);
  let live = data.slice();

  const remove = list => {
    live = live.filter(d => !list.includes(d));
    xf.df.pulse(xf.source, changeset().remove(list)).run();
  };
  const update = (dim, range) => {
    ranges[dim] = range;
    xf.df.update(xf.queries[dim], range);
  };

  xf.df.pulse(xf.source, changeset().insert(data)).run();
  check(t, xf, live, ranges, 'initial');

  // remove: id 0 passes both, id 5 fails x only, id 3 fails y only,
  // id 1 fails both
  remove([data[0], data[1], data[3], data[5]]);
  check(t, xf, live, ranges, 'after first removal');

  // range updates must use the re-indexed dimension indices
  update(0, [0, 10]);
  xf.df.run();
  check(t, xf, live, ranges, 'single update after removal');

  update(0, [3, 6]);
  update(1, [0, 5]);
  xf.df.run();
  check(t, xf, live, ranges, 'multi update after removal');

  // modifying a non-indexed field passes the tuple through as a mod
  // only on views whose filters it passes (uses re-indexed tuples)
  // id 4 (x=3, y=1) passes both, id 2 (x=7, y=4) fails x only,
  // id 9 (x=8, y=5) fails both
  xf.df.pulse(xf.source, changeset()
    .modify(data[4], 'tag', 'a')
    .modify(data[2], 'tag', 'b')
    .modify(data[9], 'tag', 'c')).run();
  check(t, xf, live, ranges, 'after modify');
  const mods = key => ids(xf.views[key].pulse.materialize().mod);
  t.deepEqual(mods(0), [4], 'all-filter view receives passing mod');
  t.deepEqual(mods(1), [2, 4], 'x-ignoring view receives mods passing y');
  t.deepEqual(mods(2), [4], 'y-ignoring view receives mods passing x');

  // second removal of low-index tuples shifts indices again
  remove([data[2], data[4], data[6]]);
  check(t, xf, live, ranges, 'after second removal');

  update(1, [0, 10]);
  xf.df.run();
  check(t, xf, live, ranges, 'single update after second removal');

  update(0, [0, 5]);
  update(1, [3, 8]);
  xf.df.run();
  check(t, xf, live, ranges, 'multi update after second removal');

  t.end();
});

tape('Crossfilter merges appended tuples into existing indices', t => {
  // NOTE: appended tuples are kept inside the active ranges. Tuples appended
  // outside them are mis-flagged; see the todo test below.
  const ranges = [[2, 8], [2, 8]],
        xf = setup(['x', 'y'], ranges);
  const batch1 = makeData([2, 4, 6, 7], [6, 5, 3, 2]),
        batch2 = [
          {id: 4, x: 5, y: 2}, {id: 5, x: 3, y: 6}, {id: 6, x: 4, y: 4},
          {id: 7, x: 7, y: 7}, {id: 8, x: 2, y: 3}
        ];
  let live = batch1.slice();

  xf.df.pulse(xf.source, changeset().insert(batch1)).run();
  check(t, xf, live, ranges, 'first batch');

  live = live.concat(batch2);
  xf.df.pulse(xf.source, changeset().insert(batch2)).run();
  check(t, xf, live, ranges, 'second batch merged');

  // narrowing walks the merged index: values and tuple indices must align
  ranges[0] = [4, 6];
  xf.df.update(xf.queries[0], ranges[0]).run();
  check(t, xf, live, ranges, 'x narrowed over merged index');

  ranges[0] = [3, 8];
  ranges[1] = [3, 5];
  xf.df.update(xf.queries[0], ranges[0])
    .update(xf.queries[1], ranges[1])
    .run();
  check(t, xf, live, ranges, 'x and y updated over merged index');

  // remove from merged indices, then append again
  const gone = [batch1[1], batch2[0], batch2[3]];
  live = live.filter(d => !gone.includes(d));
  xf.df.pulse(xf.source, changeset().remove(gone)).run();
  check(t, xf, live, ranges, 'removed from merged index');

  const batch3 = [{id: 9, x: 4, y: 4}, {id: 10, x: 3, y: 3}];
  live = live.concat(batch3);
  xf.df.pulse(xf.source, changeset().insert(batch3)).run();
  check(t, xf, live, ranges, 'third batch merged after removal');

  ranges[0] = [0, 10];
  ranges[1] = [0, 4];
  xf.df.update(xf.queries[0], ranges[0])
    .update(xf.queries[1], ranges[1])
    .run();
  check(t, xf, live, ranges, 'final ranges');

  t.end();
});

// Known bug: SortedIndex.insert drops the base offset when merging into a non-empty index. Remove {todo: true} once fixed.
tape('Crossfilter filters tuples appended outside the active range', {todo: true}, t => {
  const ranges = [[0, 3]],
        xf = setup(['x'], ranges),
        batch1 = [{id: 0, x: 1}, {id: 1, x: 2}, {id: 2, x: 5}],
        batch2 = [{id: 3, x: 10}, {id: 4, x: 0}];

  xf.df.pulse(xf.source, changeset().insert(batch1)).run();
  xf.df.pulse(xf.source, changeset().insert(batch2)).run();

  // x = 10 must not pass the filter, x = 1 must keep passing it
  t.deepEqual(ids(xf.views[0].value), [0, 1, 4], 'filtered ids');
  t.deepEqual(xf.views[0].value.map(d => d.x).sort(byNumber), [0, 1, 2],
    'filtered values');

  t.end();
});
