import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, joinaggregate as JoinAggregate} from '../index.js';

tape('JoinAggregate extends tuples with aggregate values', t => {
  const data = [
    {k:'a', v:1}, {k:'b', v:3},
    {k:'a', v:2}, {k:'b', v:4}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(JoinAggregate, {
        groupby: [key],
        fields: [val, val, val, val],
        ops: ['count', 'sum', 'min', 'max'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  let d = out.value;

  t.equal(d.length, 4);
  t.equal(d[0].k, 'a');
  t.equal(d[0].v, 1);
  t.equal(d[0].count_v, 2);
  t.equal(d[0].sum_v, 3);
  t.equal(d[0].min_v, 1);
  t.equal(d[0].max_v, 2);
  t.equal(d[1].k, 'b');
  t.equal(d[1].v, 3);
  t.equal(d[1].count_v, 2);
  t.equal(d[1].sum_v, 7);
  t.equal(d[1].min_v, 3);
  t.equal(d[1].max_v, 4);

  // -- test rems
  df.pulse(col, changeset().remove(data.slice(0, 2))).run();
  d = out.value;
  t.equal(d.length, 2);
  t.equal(d[0].k, 'a');
  t.equal(d[0].v, 2);
  t.equal(d[0].count_v, 1);
  t.equal(d[0].sum_v, 2);
  t.equal(d[0].min_v, 2);
  t.equal(d[0].max_v, 2);
  t.equal(d[1].k, 'b');
  t.equal(d[1].v, 4);
  t.equal(d[1].count_v, 1);
  t.equal(d[1].sum_v, 4);
  t.equal(d[1].min_v, 4);
  t.equal(d[1].max_v, 4);

  // -- test mods, no groupby change
  df.pulse(col, changeset().modify(data[2], 'v', 3)).run();
  d = out.value;
  t.equal(d.length, 2);
  t.equal(d[0].k, 'a');
  t.equal(d[0].v, 3);
  t.equal(d[0].count_v, 1);
  t.equal(d[0].sum_v, 3);
  t.equal(d[0].min_v, 3);
  t.equal(d[0].max_v, 3);
  t.equal(d[1].k, 'b');
  t.equal(d[1].v, 4);
  t.equal(d[1].count_v, 1);
  t.equal(d[1].sum_v, 4);
  t.equal(d[1].min_v, 4);
  t.equal(d[1].max_v, 4);

  // -- test mods, groupby change
  df.pulse(col, changeset().modify(data[2], 'k', 'b')).run();
  d = out.value;
  t.equal(d.length, 2);
  t.equal(d[0].k, 'b');
  t.equal(d[0].v, 3);
  t.equal(d[0].count_v, 2);
  t.equal(d[0].sum_v, 7);
  t.equal(d[0].min_v, 3);
  t.equal(d[0].max_v, 4);
  t.equal(d[1].k, 'b');
  t.equal(d[1].v, 4);
  t.equal(d[1].count_v, 2);
  t.equal(d[1].sum_v, 7);
  t.equal(d[1].min_v, 3);
  t.equal(d[1].max_v, 4);

  t.end();
});

tape('JoinAggregate handles count aggregates', t => {
  let data = [
    {foo:0, bar:1},
    {foo:2, bar:3},
    {foo:4, bar:5}
  ];

  var foo = field('foo'),
      bar = field('bar'),
      df, col, agg, out, d;

  // counts only
  df = new Dataflow();
  col = df.add(Collect);
  agg = df.add(JoinAggregate, {
    fields: [null, foo, bar],
    ops: ['count', 'count', 'count'],
    pulse: col
  });
  out = df.add(Collect, {pulse: agg});

  df.pulse(col, changeset().insert(data)).run();
  d = out.value;
  t.equal(d.length, 3);
  t.equal(Object.keys(d[0]).length, 5); // fields + outputs
  t.equal(d[0].foo, 0);
  t.equal(d[0].bar, 1);
  t.equal(d[0].count, 3);
  t.equal(d[0].count_foo, 3);
  t.equal(d[0].count_bar, 3);
  t.equal(d[1].foo, 2);
  t.equal(d[1].bar, 3);
  t.equal(d[1].count, 3);
  t.equal(d[1].count_foo, 3);
  t.equal(d[1].count_bar, 3);
  t.equal(d[2].foo, 4);
  t.equal(d[2].bar, 5);
  t.equal(d[2].count, 3);
  t.equal(d[2].count_foo, 3);
  t.equal(d[2].count_bar, 3);

  // multiple counts plus other measures
  df = new Dataflow();
  col = df.add(Collect);
  agg = df.add(JoinAggregate, {
    fields: [null, foo, bar, bar],
    ops: ['count', 'sum', 'sum', 'count'],
    pulse: col
  });
  out = df.add(Collect, {pulse: agg});

  data = [
    {foo:0, bar:1},
    {foo:2, bar:3},
    {foo:4, bar:5}
  ];

  df.pulse(col, changeset().insert(data)).run();
  d = out.value;
  t.equal(d.length, 3);
  t.equal(Object.keys(d[0]).length, 6); // fields + outputs
  t.equal(d[0].foo, 0);
  t.equal(d[0].bar, 1);
  t.equal(d[0].count, 3);
  t.equal(d[0].sum_foo, 6);
  t.equal(d[0].sum_bar, 9);
  t.equal(d[0].count_bar, 3);
  t.equal(d[1].foo, 2);
  t.equal(d[1].bar, 3);
  t.equal(d[1].count, 3);
  t.equal(d[1].sum_foo, 6);
  t.equal(d[1].sum_bar, 9);
  t.equal(d[1].count_bar, 3);
  t.equal(d[2].foo, 4);
  t.equal(d[2].bar, 5);
  t.equal(d[2].count, 3);
  t.equal(d[2].sum_foo, 6);
  t.equal(d[2].sum_bar, 9);
  t.equal(d[2].count_bar, 3);

  t.end();
});

tape('JoinAggregate handles distinct aggregates', t => {
  const data = [
    {foo:null},
    {foo:null},
    {foo:undefined},
    {foo:undefined},
    {foo:NaN},
    {foo:NaN},
    {foo:0},
    {foo:0}
  ];

  var foo = field('foo'),
      df, col, agg, out, d, i, n;

  // counts only
  df = new Dataflow();
  col = df.add(Collect);
  agg = df.add(JoinAggregate, {
    fields: [foo],
    ops: ['distinct'],
    pulse: col
  });
  out = df.add(Collect, {pulse: agg});

  df.pulse(col, changeset().insert(data)).run();
  d = out.value;
  n = data.length;
  t.equal(d.length, n);
  for (i=0; i<n; ++i) {
    t.equal(d[i].distinct_foo, 4);
  }

  df.pulse(col, changeset().remove(data[0])).run();
  d = out.value;
  n = data.length - 1;
  t.equal(d.length, n);
  for (i=0; i<n; ++i) {
    t.equal(d[i].distinct_foo, 4);
  }

  df.pulse(col, changeset().remove(data[1])).run();
  d = out.value;
  n = data.length - 2;
  t.equal(d.length, n);
  for (i=0; i<n; ++i) {
    t.equal(d[i].distinct_foo, 3);
  }

  t.end();
});

tape('JoinAggregate keeps group names away from built-in properties', t => {
  const data = [{k: 'a'}, {k: 'a'}],
        df = new Dataflow(),
        col = df.add(Collect);
  df.add(JoinAggregate, {groupby: [field('k')], pulse: col});

  try {
    df.pulse(col, changeset().insert(data)).run();
    df.pulse(col, changeset().modify(data[0], 'k', '__proto__')).run();

    t.deepEqual(data.map(d => d.count), [1, 1]);
    t.notOk(Object.hasOwn(Object.prototype, 'num'));
  } finally {
    delete Object.prototype.num;
  }
  t.end();
});
