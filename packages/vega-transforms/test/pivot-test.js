import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, pivot as Pivot} from '../index.js';

tape('Pivot pivots values', t => {
  const data = [
    {a:'A', b:'u', c:1},
    {a:'A', b:'v', c:2},
    {a:'B', b:'u', c:3},
    {a:'B', b:'v', c:4},
    {a:'C', b:'u', c:5},
    {a:'C', b:'v', c:6}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, value: c, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  t.equal(d.length, 3);
  t.equal(d[0].a, 'A');
  t.equal(d[0].u, 1);
  t.equal(d[0].v, 2);
  t.equal(d[1].a, 'B');
  t.equal(d[1].u, 3);
  t.equal(d[1].v, 4);
  t.equal(d[2].a, 'C');
  t.equal(d[2].u, 5);
  t.equal(d[2].v, 6);

  // -- process mods
  df.pulse(c0, changeset().modify(data[1], 'c', 9)).run();
  d = out.value;
  t.equal(d[0].a, 'A');
  t.equal(d[0].u, 1);
  t.equal(d[0].v, 9);

  // -- process block rems
  df.pulse(c0, changeset().remove(data.slice(4))).run();
  d = out.value;
  t.equal(d.length, 2);
  t.equal(d[0].a, 'A');
  t.equal(d[0].u, 1);
  t.equal(d[0].v, 9);
  t.equal(d[1].a, 'B');
  t.equal(d[1].u, 3);
  t.equal(d[1].v, 4);

  // -- process partial rems
  df.pulse(c0, changeset().remove([data[0], data[3]])).run();
  d = out.value;
  t.equal(d.length, 2);
  t.equal(d[0].a, 'A');
  t.equal(d[0].u, undefined);
  t.equal(d[0].v, 9);
  t.equal(d[1].a, 'B');
  t.equal(d[1].u, 3);
  t.equal(d[1].v, undefined);

  t.end();
});

tape('Pivot aggregates dates with the same column name across groups', t => {
  const date = new Date(2025, 3, 1),
        next = new Date(2025, 3, 2),
        item = {dept: 'B', date: new Date(+date), units: 8},
        df = new Dataflow(),
        input = df.add(Collect),
        pivot = df.add(Pivot, {
          groupby: [field('dept')],
          field: field('date'),
          value: field('units'),
          pulse: input
        }),
        out = df.add(Collect, {pulse: pivot});

  df.pulse(input, changeset().insert([
    {dept: 'A', date, units: 3},
    {dept: 'A', date: new Date(+date), units: 5},
    {dept: 'B', date: next, units: 2},
    item
  ])).run();

  t.equal(out.value[0][date], 8);
  t.equal(out.value[1][date], 8);

  df.pulse(input, changeset().modify(item, 'date', new Date(+next))).run();
  t.equal(out.value[1][date], undefined);
  t.equal(out.value[1][next], 10);
  t.end();
});

tape('Pivot uses the first raw key to apply the limit', t => {
  const df = new Dataflow(),
        input = df.add(Collect),
        pivot = df.add(Pivot, {
          field: field('code'),
          value: field('units'),
          limit: 1,
          pulse: input
        }),
        out = df.add(Collect, {pulse: pivot});

  df.pulse(input, changeset().insert([
    {code: 2, units: 3},
    {code: '2', units: 5},
    {code: '10', units: 1}
  ])).run();

  t.equal(out.value[0][2], 8);
  t.equal(out.value[0][10], undefined);
  t.end();
});

tape('Pivot finds columns by their output name', t => {
  const code = value => ({valueOf: () => value, toString: () => 'code'}),
        df = new Dataflow(),
        input = df.add(Collect),
        pivot = df.add(Pivot, {
          field: field('code'),
          value: field('units'),
          pulse: input
        }),
        out = df.add(Collect, {pulse: pivot});

  df.pulse(input, changeset().insert([
    {code: code(1), units: 3},
    {code: code(2), units: 5}
  ])).run();

  t.equal(out.value[0][1], 3);
  t.equal(out.value[0][2], 5);
  t.end();
});

tape('Pivot pivots values within limit', t => {
  const data = [
    {a:'A', b:'u', c:1},
    {a:'A', b:'v', c:2},
    {a:'A', b:'w', c:3},
    {a:'B', b:'u', c:4},
    {a:'B', b:'v', c:5},
    {a:'B', b:'w', c:6}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, value: c, limit: 2, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  t.equal(d.length, 2);
  t.equal(Object.keys(d[0]).length, 3);
  t.equal(d[0].a, 'A');
  t.equal(d[0].u, 1);
  t.equal(d[0].v, 2);
  t.equal(d[0].w, undefined);
  t.equal(Object.keys(d[1]).length, 3);
  t.equal(d[1].a, 'B');
  t.equal(d[1].u, 4);
  t.equal(d[1].v, 5);
  t.equal(d[1].w, undefined);

  t.end();
});

tape('Pivot handles count aggregate', t => {
  const data = [
    {a:'A', b:'u', c:1},
    {a:'A', b:'v', c:null},
    {a:'B', b:'v', c:4},
    {a:'C', b:'u', c:undefined}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, op: 'count', value: c, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  t.equal(d.length, 3);
  t.equal(d[0].a, 'A');
  t.equal(d[0].u, 1);
  t.equal(d[0].v, 1);
  t.equal(d[1].a, 'B');
  t.equal(d[1].u, 0);
  t.equal(d[1].v, 1);
  t.equal(d[2].a, 'C');
  t.equal(d[2].u, 1);
  t.equal(d[2].v, 0);

  t.end();
});

tape('Pivot handles values that match Object.prototype property names', t => {
  const data = [
    {a:'A', b:'constructor', c:1},
    {a:'A', b:'toString', c:2},
    {a:'A', b:'u', c:3},
    {a:'B', b:'constructor', c:4}
  ];

  var a = field('a'),
      b = field('b'),
      c = field('c'),
      df = new Dataflow(),
      c0 = df.add(Collect),
      pd = df.add(Pivot, {groupby: [a], field: b, value: c, pulse: c0}),
      out = df.add(Collect, {pulse: pd}),
      d;

  // -- process adds
  df.pulse(c0, changeset().insert(data)).run();
  d = out.value;
  t.equal(d.length, 2);
  t.deepEqual(Object.keys(d[0]), ['a', 'constructor', 'toString', 'u']);
  t.equal(d[0].constructor, 1);
  t.equal(d[0].toString, 2);
  t.equal(d[0].u, 3);
  t.equal(d[1].constructor, 4);

  // -- process mods
  df.pulse(c0, changeset().modify(data[0], 'c', 9)).run();
  d = out.value;
  t.equal(d[0].constructor, 9);

  t.end();
});
