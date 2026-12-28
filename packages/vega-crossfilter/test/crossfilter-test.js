import tape from 'tape';
import {compare, field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {crossfilter as CrossFilter, resolvefilter as ResolveFilter} from '../index.js';
import {collect as Collect, formula as Formula} from 'vega-transforms';

tape('Crossfilter filters tuples', t => {
  const data = [
    {a: 1, b: 1, c:0}, {a: 2, b: 2, c:1},
    {a: 4, b: 4, c:2}, {a: 3, b: 3, c:3}
  ];

  var a = field('a'),
      b = field('b'),
      df = new Dataflow(),
      r1 = df.add([0, 5]),
      r2 = df.add([0, 5]),
      c0 = df.add(Collect),
      cf = df.add(CrossFilter, {fields:[a,b], query:[r1,r2], pulse:c0}),
      f1 = df.add(ResolveFilter, {ignore:2, filter:cf, pulse:cf}),
      o1 = df.add(Collect, {pulse: f1}),
      f2 = df.add(ResolveFilter, {ignore:1, filter:cf, pulse:cf}),
      o2 = df.add(Collect, {pulse: f2}),
      fn = df.add(ResolveFilter, {ignore:0, filter:cf, pulse:cf}),
      on = df.add(Collect, {pulse: fn});

  // -- add data
  df.pulse(c0, changeset().insert(data)).run();
  t.equal(o1.value.length, 4);
  t.equal(o2.value.length, 4);
  t.equal(on.value.length, 4);

  // -- update single query
  df.update(r2, [1,3]).run();
  t.equal(o1.value.length, 4);
  t.equal(o2.value.length, 2);
  t.equal(on.value.length, 2);

  // -- update multiple queries
  df.update(r1, [1,4])
    .update(r2, [3,5])
    .run();
  t.equal(o1.value.length, 3);
  t.equal(o2.value.length, 2);
  t.equal(on.value.length, 1);

  // -- remove data
  df.pulse(c0, changeset().remove(data.slice(0, 2))).run();
  t.equal(o1.value.length, 1);
  t.equal(o2.value.length, 2);
  t.equal(on.value.length, 1);

  // -- remove more data
  df.pulse(c0, changeset().remove(data.slice(-2))).run();
  t.equal(o1.value.length, 0);
  t.equal(o2.value.length, 0);
  t.equal(on.value.length, 0);

  // -- add data back
  df.pulse(c0, changeset().insert(data)).run();
  t.equal(o1.value.length, 3);
  t.equal(o2.value.length, 2);
  t.equal(on.value.length, 1);

  // -- modify non-indexed values
  df.pulse(c0, changeset()
    .modify(data[0], 'c', 5)
    .modify(data[3], 'c', 5)).run();
  t.equal(o1.value.length, 3);
  t.equal(o2.value.length, 2);
  t.equal(on.value.length, 1);
  t.equal(o1.pulse.materialize().mod.length, 2);
  t.equal(o2.pulse.materialize().mod.length, 1);
  t.equal(on.pulse.materialize().mod.length, 1);

  t.end();
});

tape('Crossfilter range is half-open [min, max)', t => {
  const data = [{x: 1}, {x: 2}, {x: 3}, {x: 4}, {x: 5}];

  var df = new Dataflow(),
      range = df.add([2, 4]),
      c0 = df.add(Collect),
      cf = df.add(CrossFilter, {fields:[field('x')], query:[range], pulse:c0}),
      out = df.add(Collect, {pulse: df.add(ResolveFilter, {ignore:0, filter:cf, pulse:cf})});

  // -- range [2, 4) includes min=2, excludes max=4
  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(out.value.map(d => d.x).sort(), [2, 3]);

  t.end();
});

tape('Crossfilter consolidates after remove', t => {
  const data = [
    {a: 1, b: 1, c:0}, {a: 2, b: 2, c:1},
    {a: 4, b: 4, c:2}, {a: 3, b: 3, c:3}
  ];

  var a = field('a'),
      b = field('b'),
      df = new Dataflow(),
      r1 = df.add([0, 4]),
      r2 = df.add([0, 4]),
      c0 = df.add(Collect),
      cf = df.add(CrossFilter, {fields:[a,b], query:[r1,r2], pulse:c0});

  // -- add data
  df.pulse(c0, changeset().insert(data)).run();

  // -- remove data
  df.pulse(c0, changeset().remove(data.slice(0, 2))).run();

  // crossfilter consolidates after removal
  // this happens *after* propagation completes

  // were dimensions appropriately remapped?
  cf._dims.map(dim => {
    t.equal(dim.size(), 2);

    const idx = dim.index();
    t.equal(idx[0], 1);
    t.equal(idx[1], 0);
  });

  // was the filter state appropriately updated?
  var d = cf.value.data(),
      curr = cf.value.curr();
  t.equal(cf.value.size(), 2);
  t.equal(d[0], data[2]);
  t.equal(d[1], data[3]);
  t.equal(curr[0], (1 << 2) - 1); // first filter should fail all
  t.equal(curr[1], 0); // second filter should pass all

  t.end();
});

tape('Crossfilter excludes null values without hiding in-range rows', t => {
  const data = [
    {day: 0, temp: -6}, {day: 1, temp: 4}, {day: 2, temp: null},
    {day: 3, temp: -2}, {day: 4, temp: 9}, {day: 5, temp: null},
    {day: 6, temp: 12}, {day: 7, temp: -9}, {day: 8, temp: 7}
  ];

  const f = field('temp'),
        df = new Dataflow(),
        q = df.add([-10, 16]),
        c0 = df.add(Collect),
        cf = df.add(CrossFilter, {fields: [f], query: [q], pulse: c0}),
        rf = df.add(ResolveFilter, {ignore: 0, filter: cf, pulse: cf}),
        out = df.add(Collect, {pulse: rf});

  df.pulse(c0, changeset().insert(data)).run();

  t.deepEqual(out.value.map(d => d.temp), [-6, 4, -2, 9, 12, -9, 7]);
  t.end();
});

tape('Crossfilter reindexes modified tuples without removals', t => {
  const data = [{id: 1, v: 1}, {id: 2, v: 5}, {id: 3, v: 9}];

  const v = field('v'),
        df = new Dataflow(),
        q = df.add([0, 6]),
        c0 = df.add(Collect),
        cf = df.add(CrossFilter, {fields: [v], query: [q], pulse: c0}),
        rf = df.add(ResolveFilter, {ignore: 0, filter: cf, pulse: cf}),
        out = df.add(Collect, {pulse: rf});

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(out.value.map(d => d.id), [1, 2]);

  // -- move an in-range value out of range
  df.pulse(c0, changeset().modify(data[1], 'v', 8)).run();
  t.deepEqual(out.value.map(d => d.id), [1]);

  // -- move it back into range
  df.pulse(c0, changeset().modify(data[1], 'v', 3)).run();
  t.deepEqual(out.value.map(d => d.id).sort(), [1, 2]);

  t.end();
});

tape('Crossfilter reindexing one field keeps other dimensions', t => {
  const data = [{a: 1, b: 1}, {a: 2, b: 9}, {a: 3, b: 2}];

  const a = field('a'),
        b = field('b'),
        df = new Dataflow(),
        qa = df.add([0, 5]),
        qb = df.add([0, 5]),
        c0 = df.add(Collect),
        cf = df.add(CrossFilter, {fields: [a, b], query: [qa, qb], pulse: c0}),
        rf = df.add(ResolveFilter, {ignore: 0, filter: cf, pulse: cf}),
        out = df.add(Collect, {pulse: rf});

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(out.value.map(d => d.a).sort(), [1, 3]);

  // -- modify field a only: the b filter must still exclude a: 2
  df.pulse(c0, changeset().modify(data[1], 'a', 4)).run();
  t.deepEqual(out.value.map(d => d.a).sort(), [1, 3]);

  // -- move a out of range for a tuple that passes b
  df.pulse(c0, changeset().modify(data[2], 'a', 7)).run();
  t.deepEqual(out.value.map(d => d.a), [1]);

  t.end();
});

tape('Crossfilter reindex follows slot order under a sorted source', t => {
  const data = [{id: 1, v: 1}, {id: 2, v: 5}, {id: 3, v: 9}];

  const v = field('v'),
        df = new Dataflow(),
        q = df.add([0, 6]),
        c0 = df.add(Collect, {sort: compare('v')}),
        cf = df.add(CrossFilter, {fields: [v], query: [q], pulse: c0}),
        rf = df.add(ResolveFilter, {ignore: 0, filter: cf, pulse: cf}),
        out = df.add(Collect, {pulse: rf});

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(out.value.map(d => d.id).sort(), [1, 2]);

  // -- move id 1 out of range; source order differs from slot order
  df.pulse(c0, changeset().modify(data[0], 'v', 8)).run();
  t.deepEqual(out.value.map(d => d.id), [2]);

  // -- move it back
  df.pulse(c0, changeset().modify(data[0], 'v', 2)).run();
  t.deepEqual(out.value.map(d => d.id).sort(), [1, 2]);

  // -- remove one row and modify another in the same pulse
  // (two dimensions: single-filter resolvers do not propagate removals)
  const data2 = [{id: 1, v: 1, w: 0}, {id: 2, v: 5, w: 0}, {id: 3, v: 9, w: 0}],
        df2 = new Dataflow(),
        d0 = df2.add(Collect, {sort: compare('v')}),
        cf2 = df2.add(CrossFilter, {
          fields: [v, field('w')], query: [df2.add([0, 6]), df2.add([-1, 1])], pulse: d0
        }),
        rf2 = df2.add(ResolveFilter, {ignore: 0, filter: cf2, pulse: cf2}),
        out2 = df2.add(Collect, {pulse: rf2});

  df2.pulse(d0, changeset().insert(data2)).run();
  t.deepEqual(out2.value.map(d => d.id).sort(), [1, 2]);

  df2.pulse(d0, changeset().remove(data2[1]).modify(data2[0], 'v', 7)).run();
  t.deepEqual(out2.value.map(d => d.id), []);

  // -- a further modify
  df2.pulse(d0, changeset().modify(data2[0], 'v', 4)).run();
  t.deepEqual(out2.value.map(d => d.id), [1]);

  t.end();
});

tape('Crossfilter reindex passes mods through resolvers ignoring the dimension', t => {
  const data = [{id: 1, a: 1, b: 1}, {id: 2, a: 2, b: 9}];

  const a = field('a'),
        b = field('b'),
        df = new Dataflow(),
        qa = df.add([0, 5]),
        qb = df.add([0, 5]),
        c0 = df.add(Collect),
        cf = df.add(CrossFilter, {fields: [a, b], query: [qa, qb], pulse: c0}),
        rf = df.add(ResolveFilter, {ignore: 1, filter: cf, pulse: cf}),
        fm = df.add(Formula, {expr: Object.assign(d => 2 * d.a, {fields: ['a']}), as: 'a2', pulse: rf}),
        out = df.add(Collect, {pulse: fm}),
        ids = pulse => pulse.materialize().add.map(d => d.id);

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(out.value.map(d => d.id), [1]);
  t.equal(out.value[0].a2, 2);

  // -- change a out of its range; resolver ignores a, so the row stays
  df.pulse(c0, changeset().modify(data[0], 'a', 9)).run();
  t.deepEqual(out.value.map(d => d.id), [1]);
  t.equal(out.value[0].a2, 18);

  // -- row 2 newly enters the resolver's view (b in range) while a changes:
  // it must be added, not also modified
  df.pulse(c0, changeset().modify(data[1], 'a', 7).modify(data[1], 'b', 3)).run();
  t.deepEqual(out.value.map(d => d.id).sort(), [1, 2]);
  t.equal(out.value.find(d => d.id === 2).a2, 14);
  t.deepEqual(ids(rf.pulse), [2]);
  t.deepEqual(rf.pulse.materialize().mod.map(d => d.id), []);
  t.end();
});

tape('ResolveFilter rejects non-CrossFilter bitmap objects', t => {
  let calls = 0;
  const cb = () => (++calls, []);
  const errors = [];
  const df = new Dataflow();
  df.error = e => errors.push(String(e));
  const c0 = df.add(Collect);
  df.add(ResolveFilter, {
    ignore: 0,
    filter: {mask: 1, data: cb, curr: cb, prev: cb},
    pulse: c0
  });

  df.pulse(c0, changeset().insert([{a: 1}])).run();
  t.equal(calls, 0);
  t.ok(errors.some(e => /ResolveFilter filter must be a CrossFilter bitmap/.test(e)));
  t.end();
});
