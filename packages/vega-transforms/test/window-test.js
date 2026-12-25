import tape from 'tape';
import {compare, field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, window as Window} from '../index.js';

function match(t, actual, expect) {
  for (const k in expect) {
    t.equal(actual[k], expect[k]);
  }
}

tape('Window applies parameters to exponential aggregations', t => {
  const data = [{i:0, v:10}, {i:1, v:30}, {i:2, v:50}],
        val = field('v'),
        df = new Dataflow(),
        col = df.add(Collect);

  df.add(Window, {
    sort: compare('i'),
    frame: [-1, 0],
    ops: ['exponential', 'exponentialb', 'exponential', 'lag'],
    fields: [val, val, val, val],
    params: [0.5, 0.25, 0.5, 2],
    aggregate_params: [null, null, 0],
    as: ['ema', 'biased', 'latest', 'lagged'],
    pulse: col
  });
  df.pulse(col, changeset().insert(data)).run();

  const expected = [10, 70 / 3, 130 / 3];
  t.ok(data.every((d, i) => Math.abs(d.ema - expected[i]) < 1e-12), 'window averages');
  t.deepEqual(data.map(d => d.biased), [7.5, 24.375, 43.125], 'independent decay');
  t.deepEqual(data.map(d => d.latest), [10, 30, 50], 'explicit zero decay');
  t.deepEqual(data.map(d => d.lagged), [null, null, 10], 'existing window parameter');
  t.end();
});


tape('Window initializes following frames separately by group', t => {
  const data = [
    {g:'a', i:0, v:10}, {g:'b', i:1, v:200},
    {g:'a', i:2, v:null}, {g:'b', i:3, v:400},
    {g:'a', i:4, v:30}, {g:'b', i:5, v:600}
  ];
  const val = field('v'), df = new Dataflow(), col = df.add(Collect);

  df.add(Window, {
    groupby: [field('g')],
    sort: compare('i'),
    frame: [1, 2],
    ops: ['exponential', 'mean', 'count'],
    fields: [val, val, null],
    params: [0, null, null],
    as: ['ema', 'avg', 'n'],
    pulse: col
  });
  df.pulse(col, changeset().insert(data)).run();

  t.deepEqual(data.map(d => [d.ema, d.avg, d.n]), [
    [30, 30, 2], [600, 500, 2], [30, 30, 1], [600, 600, 1],
    [undefined, undefined, 0], [undefined, undefined, 0]
  ]);
  t.end();
});


tape('Window processes single partition', t => {
  const data = [
    {k:'a', v:1, key:0},
    {k:'b', v:3, key:1},
    {k:'a', v:2, key:2},
    {k:'b', v:4, key:2},
    {k:'a', v:3, key:3}
  ];

  var val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(Window, {
        sort: compare('key'),
        frame: [null, 0],
        ignorePeers: true,
        fields: [
          null, val, val, val,
          null, null, null, null,
          null, null, val, val,
          val, val, val
        ],
        ops: [
          'count', 'sum', 'min', 'max',
          'row_number', 'rank', 'dense_rank', 'percent_rank',
          'cume_dist', 'ntile', 'lag', 'lead',
          'first_value', 'last_value', 'nth_value'
        ],
        params: [
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 2, 1, 1,
          0, 0, 2
        ],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  let d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {
    k: 'a', v: 1, key: 0,
    count: 1, sum_v: 1, min_v: 1, max_v: 1,
    row_number: 1, rank: 1, dense_rank: 1, percent_rank: 0,
    cume_dist: 0.2, ntile: 1, lag_v: null, lead_v: 3,
    first_value_v: 1, last_value_v: 1, nth_value_v: null
  });
  match(t, d[1], {
    k: 'b', v: 3, key: 1,
    count: 2, sum_v: 4, min_v: 1, max_v: 3,
    row_number: 2, rank: 2, dense_rank: 2, percent_rank: 0.25,
    cume_dist: 0.4, ntile: 1, lag_v: 1, lead_v: 2,
    first_value_v: 1, last_value_v: 3, nth_value_v: 3
  });
  match(t, d[2], {
    k: 'a', v: 2, key: 2,
    count: 3, sum_v: 6, min_v: 1, max_v: 3,
    row_number: 3, rank: 3, dense_rank: 3, percent_rank: 0.5,
    cume_dist: 0.8, ntile: 2, lag_v: 3, lead_v: 4,
    first_value_v: 1, last_value_v: 2, nth_value_v: 3
  });
  match(t, d[3], {
    k: 'b', v: 4, key: 2,
    count: 4, sum_v: 10, min_v: 1, max_v: 4,
    row_number: 4, rank: 3, dense_rank: 3, percent_rank: 0.5,
    cume_dist: 0.8, ntile: 2, lag_v: 2, lead_v: 3,
    first_value_v: 1, last_value_v: 4, nth_value_v: 3
  });
  match(t, d[4], {
    k: 'a', v: 3, key: 3,
    count: 5, sum_v: 13, min_v: 1, max_v: 4,
    row_number: 5, rank: 5, dense_rank: 4, percent_rank: 1,
    cume_dist: 1, ntile: 2, lag_v: 4, lead_v: null,
    first_value_v: 1, last_value_v: 3, nth_value_v: 3
  });

  // -- test rem
  df.pulse(col, changeset().remove([data[1], data[3]])).run();
  d = out.value;
  t.equal(d.length, data.length - 2);
  match(t, d[0], {
    k: 'a', v: 1, key: 0,
    count: 1, sum_v: 1, min_v: 1, max_v: 1,
    row_number: 1, rank: 1, dense_rank: 1, percent_rank: 0,
    cume_dist: 1/3, ntile: 1, lag_v: null, lead_v: 2,
    first_value_v: 1, last_value_v: 1, nth_value_v: null
  });
  match(t, d[1], {
    k: 'a', v: 2, key: 2,
    count: 2, sum_v: 3, min_v: 1, max_v: 2,
    row_number: 2, rank: 2, dense_rank: 2, percent_rank: 0.5,
    cume_dist: 2/3, ntile: 2, lag_v: 1, lead_v: 3,
    first_value_v: 1, last_value_v: 2, nth_value_v: 2
  });
  match(t, d[2], {
    k: 'a', v: 3, key: 3,
    count: 3, sum_v: 6, min_v: 1, max_v: 3,
    row_number: 3, rank: 3, dense_rank: 3, percent_rank: 1,
    cume_dist: 1, ntile: 2, lag_v: 2, lead_v: null,
    first_value_v: 1, last_value_v: 3, nth_value_v: 2
  });

  t.end();
});

tape('Window processes peers correctly', t => {
  const data = [
    {k:'a', v:1, key:0},
    {k:'b', v:3, key:1},
    {k:'a', v:2, key:2},
    {k:'b', v:4, key:2},
    {k:'a', v:3, key:3}
  ];

  var val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(Window, {
        sort: compare('key'),
        frame: [null, 0],
        ignorePeers: false,
        fields: [null, val],
        ops: ['count', 'sum'],
        as: ['count', 'sum'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  let d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {k: 'a', v: 1, count: 1, sum: 1});
  match(t, d[1], {k: 'b', v: 3, count: 2, sum: 4});
  match(t, d[2], {k: 'a', v: 2, count: 4, sum: 10});
  match(t, d[3], {k: 'b', v: 4, count: 4, sum: 10});
  match(t, d[4], {k: 'a', v: 3, count: 5, sum: 13});

  // -- test rem
  df.pulse(col, changeset().remove([data[1], data[3]])).run();
  d = out.value;
  t.equal(d.length, data.length - 2);
  match(t, d[0], {k: 'a', v: 1, count: 1, sum: 1});
  match(t, d[1], {k: 'a', v: 2, count: 2, sum: 3});
  match(t, d[2], {k: 'a', v: 3, count: 3, sum: 6});

  t.end();
});

tape('Window processes multiple partitions', t => {
  const data = [
    {k:'a', v:1, key:0},
    {k:'b', v:3, key:1},
    {k:'a', v:2, key:2},
    {k:'b', v:4, key:2},
    {k:'a', v:3, key:3}
  ];

  var val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(Window, {
        sort: compare('key'),
        groupby: [field('k')],
        frame: [null, 0],
        ignorePeers: true,
        fields: [
          null, val, val, val,
          null, null, null, null,
          null, null, val, val,
          val, val, val
        ],
        ops: [
          'count', 'sum', 'min', 'max',
          'row_number', 'rank', 'dense_rank', 'percent_rank',
          'cume_dist', 'ntile', 'lag', 'lead',
          'first_value', 'last_value', 'nth_value'
        ],
        params: [
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 2, 1, 1,
          0, 0, 2
        ],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value.sort(compare('k', 'key'));
  t.equal(d.length, data.length);
  match(t, d[0], {
    k: 'a', v: 1, key: 0,
    count: 1, sum_v: 1, min_v: 1, max_v: 1,
    row_number: 1, rank: 1, dense_rank: 1, percent_rank: 0,
    cume_dist: 1/3, ntile: 1, lag_v: null, lead_v: 2,
    first_value_v: 1, last_value_v: 1, nth_value_v: null
  });
  match(t, d[1], {
    k: 'a', v: 2, key: 2,
    count: 2, sum_v: 3, min_v: 1, max_v: 2,
    row_number: 2, rank: 2, dense_rank: 2, percent_rank: 0.5,
    cume_dist: 2/3, ntile: 2, lag_v: 1, lead_v: 3,
    first_value_v: 1, last_value_v: 2, nth_value_v: 2
  });
  match(t, d[2], {
    k: 'a', v: 3, key: 3,
    count: 3, sum_v: 6, min_v: 1, max_v: 3,
    row_number: 3, rank: 3, dense_rank: 3, percent_rank: 1,
    cume_dist: 1, ntile: 2, lag_v: 2, lead_v: null,
    first_value_v: 1, last_value_v: 3, nth_value_v: 2
  });
  match(t, d[3], {
    k: 'b', v: 3, key: 1,
    count: 1, sum_v: 3, min_v: 3, max_v: 3,
    row_number: 1, rank: 1, dense_rank: 1, percent_rank: 0,
    cume_dist: 0.5, ntile: 1, lag_v: null, lead_v: 4,
    first_value_v: 3, last_value_v: 3, nth_value_v: null
  });
  match(t, d[4], {
    k: 'b', v: 4, key: 2,
    count: 2, sum_v: 7, min_v: 3, max_v: 4,
    row_number: 2, rank: 2, dense_rank: 2, percent_rank: 1,
    cume_dist: 1, ntile: 2, lag_v: 3, lead_v: null,
    first_value_v: 3, last_value_v: 4, nth_value_v: 4
  });

  t.end();
});

tape('Window processes range frames', t => {
  const data = [
    {k:'a', v:1, key:0},
    {k:'b', v:3, key:1},
    {k:'a', v:2, key:2},
    {k:'b', v:4, key:2},
    {k:'a', v:3, key:3}
  ];

  var val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(Window, {
        sort: compare('key'),
        frame: [0, null],
        ignorePeers: false,
        fields: [null, val, val, val, val, val],
        ops: ['count', 'sum', 'min', 'max', 'first_value', 'last_value'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  let d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {
    k: 'a', v: 1, key: 0,
    count: 5, sum_v: 13, min_v: 1, max_v: 4,
    first_value_v: 1, last_value_v: 3
  });
  match(t, d[1], {
    k: 'b', v: 3, key: 1,
    count: 4, sum_v: 12, min_v: 2, max_v: 4,
    first_value_v: 3, last_value_v: 3
  });
  match(t, d[2], {
    k: 'a', v: 2, key: 2,
    count: 3, sum_v: 9, min_v: 2, max_v: 4,
    first_value_v: 2, last_value_v: 3
  });
  match(t, d[3], {
    k: 'b', v: 4, key: 2,
    count: 3, sum_v: 9, min_v: 2, max_v: 4,
    first_value_v: 2, last_value_v: 3
  });
  match(t, d[4], {
    k: 'a', v: 3, key: 3,
    count: 1, sum_v: 3, min_v: 3, max_v: 3,
    first_value_v: 3, last_value_v: 3
  });

  // -- test mod
  df.pulse(col, changeset().modify(data[3], 'key', 4)).run();
  d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {
    k: 'a', v: 1, key: 0,
    count: 5, sum_v: 13, min_v: 1, max_v: 4,
    first_value_v: 1, last_value_v: 4
  });
  match(t, d[1], {
    k: 'b', v: 3, key: 1,
    count: 4, sum_v: 12, min_v: 2, max_v: 4,
    first_value_v: 3, last_value_v: 4
  });
  match(t, d[2], {
    k: 'a', v: 2, key: 2,
    count: 3, sum_v: 9, min_v: 2, max_v: 4,
    first_value_v: 2, last_value_v: 4
  });
  match(t, d[3], {
    k: 'b', v: 4, key: 4,
    count: 1, sum_v: 4, min_v: 4, max_v: 4,
    first_value_v: 4, last_value_v: 4
  });
  match(t, d[4], {
    k: 'a', v: 3, key: 3,
    count: 2, sum_v: 7, min_v: 3, max_v: 4,
    first_value_v: 3, last_value_v: 4
  });

  t.end();
});

tape('Window processes row frames', t => {
  const data = [
    {k:'a', v:1, key:0},
    {k:'b', v:3, key:1},
    {k:'a', v:2, key:2},
    {k:'b', v:4, key:2},
    {k:'a', v:3, key:3}
  ];

  var val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(Window, {
        sort: compare('key'),
        frame: [-1, 1],
        ignorePeers: true,
        fields: [null, val, val, null],
        ops: ['count', 'sum', 'mean', 'rank'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {
    k: 'a', v: 1, key: 0,
    count: 2, sum_v: 4, mean_v: 2, rank: 1
  });
  match(t, d[1], {
    k: 'b', v: 3, key: 1,
    count: 3, sum_v: 6, mean_v: 2, rank: 2
  });
  match(t, d[2], {
    k: 'a', v: 2, key: 2,
    count: 3, sum_v: 9, mean_v: 3, rank: 3
  });
  match(t, d[3], {
    k: 'b', v: 4, key: 2,
    count: 3, sum_v: 9, mean_v: 3, rank: 3
  });
  match(t, d[4], {
    k: 'a', v: 3, key: 3,
    count: 2, sum_v: 7, mean_v: 3.5, rank: 5
  });

  t.end();
});

tape('Window processes unsorted values', t => {
  const data = [
    {key:0}, {key:1}, {key:2}, {key:3}, {key:4}
  ];

  var df = new Dataflow(),
      col = df.add(Collect),
      agg = df.add(Window, {
        ops: ['rank', 'dense_rank'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: agg});

  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {key: 0, rank: 1, dense_rank: 1});
  match(t, d[1], {key: 1, rank: 2, dense_rank: 2});
  match(t, d[2], {key: 2, rank: 3, dense_rank: 3});
  match(t, d[3], {key: 3, rank: 4, dense_rank: 4});
  match(t, d[4], {key: 4, rank: 5, dense_rank: 5});

  t.end();
});

tape('Window processes fill operations', t => {
  const data = [
    {u: 'a',  v:1, x: null,      key:0},
    {u: null, v:3, x: true,      key:1},
    {u: null,      x: false,     key:2},
    {u: 'b',  v:4, x: undefined, key:3}
  ];

  var u = field('u'),
      v = field('v'),
      x = field('x'),
      df = new Dataflow(),
      col = df.add(Collect),
      win = df.add(Window, {
        sort: compare('key'),
        ignorePeers: true,
        fields: [u, u, v, v, x, x],
        ops: [
          'next_value', 'prev_value',
          'next_value', 'prev_value',
          'next_value', 'prev_value'
        ],
        as: ['un', 'up', 'vn', 'vp', 'xn', 'xp'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: win});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {
    u: 'a', v: 1, x: null, key: 0,
    un: 'a', up: 'a', vn: 1, vp: 1, xn: true, xp: null
  });
  match(t, d[1], {
    u: null, v: 3, x: true, key: 1,
    un: 'b', up: 'a', vn: 3, vp: 3, xn: true, xp: true
  });
  match(t, d[2], {
    u: null, x: false, key: 2,
    un: 'b', up: 'a', vn: 4, vp: 3, xn: false, xp: false
  });
  match(t, d[3], {
    u: 'b', v: 4, x: undefined, key: 3,
    un: 'b', up: 'b', vn: 4, vp: 4, xn: null, xp: false
  });

  t.end();
});

tape('Window handles next_value with overwrite', t => {
  const data = [
    {u: 'a',  v:1, x: null,      key:0},
    {u: null, v:3, x: true,      key:1},
    {u: null,      x: false,     key:2},
    {u: 'b',  v:4, x: undefined, key:3}
  ];

  var u = field('u'),
      v = field('v'),
      x = field('x'),
      df = new Dataflow(),
      col = df.add(Collect),
      win = df.add(Window, {
        sort: compare('key'),
        ignorePeers: true,
        fields: [u, v, x],
        ops: ['next_value', 'next_value', 'next_value'],
        as: ['u', 'v', 'x'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: win});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {key: 0, u: 'a', v: 1, x: true});
  match(t, d[1], {key: 1, u: 'b', v: 3, x: true});
  match(t, d[2], {key: 2, u: 'b', v: 4, x: false});
  match(t, d[3], {key: 3, u: 'b', v: 4, x: null});

  t.end();
});

tape('Window handles prev_value with overwrite', t => {
  const data = [
    {u: 'a',  v:1, x: null,      key:0},
    {u: null, v:3, x: true,      key:1},
    {u: null,      x: false,     key:2},
    {u: 'b',  v:4, x: undefined, key:3}
  ];

  var u = field('u'),
      v = field('v'),
      x = field('x'),
      df = new Dataflow(),
      col = df.add(Collect),
      win = df.add(Window, {
        sort: compare('key'),
        ignorePeers: true,
        fields: [u, v, x],
        ops: ['prev_value', 'prev_value', 'prev_value'],
        as: ['u', 'v', 'x'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: win});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {key: 0, u: 'a', v: 1, x: null});
  match(t, d[1], {key: 1, u: 'a', v: 3, x: true});
  match(t, d[2], {key: 2, u: 'a', v: 3, x: false});
  match(t, d[3], {key: 3, u: 'b', v: 4, x: false});

  t.end();
});

tape('Window fill operations handle partition state', t => {
  const data = [
    {u: 'a',  v: null, key:0, idx:0},
    {u: null, v: 'b',  key:1, idx:0}
  ];

  var u = field('u'),
      v = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      win = df.add(Window, {
        groupby: [field('key')],
        sort: compare('idx'),
        fields: [u, u, v, v],
        ops: [
          'next_value', 'prev_value',
          'next_value', 'prev_value'
        ],
        as: ['un', 'up', 'vn', 'vp'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: win});

  // -- test add
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, data.length);
  match(t, d[0], {
    u: 'a', v: null, key: 0, idx: 0,
    un: 'a', up: 'a', vn: null, vp: null
  });
  match(t, d[1], {
    u: null, v: 'b', key: 1, idx: 0,
    un: null, up: null, vn: 'b', vp: 'b'
  });

  t.end();
});


tape('Window handles negative frame offsets correctly', t => {
  const data = [
    {value: 1}, {value: 2}, {value: 3}, {value: 4}, {value: 5}
  ];

  const df = new Dataflow();
  const val = field('value');
  const col = df.add(Collect);
  const win = df.add(Window, {
    sort: compare('value'),
    frame: [null, -1],
    ignorePeers: true,
    fields: [val],
    ops: ['sum'],
    as: ['sum_prev'],
    pulse: col
  });
  const out = df.add(Collect, {pulse: win});

  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;

  // For frame [null, -1], each row’s sum should be the cumulative sum up to (but not including) the current row.
  // Example: input [1, 2, 3, 4, 5] → expected [0, 1, 3, 6, 10].
  // Note: For the first row, the window is empty, so Vega emits `undefined` (not 0).
  //       This is expected behavior for empty aggregate windows; we normalize it to 0 for comparison.
  const expected = [0, 1, 3, 6, 10];
  t.equal(d.length, data.length, 'output row count');
  d.forEach((row, i) => {
    const actual = row.sum_prev == null ? 0 : row.sum_prev;
    t.equal(actual, expected[i], `row ${i} sum_prev`);
  });

  t.end();
});

tape('Window handles empty sorted range frames', t => {
  const cases = [
    {
      frame: [1, null],
      initial: [[3, 9], [3, 9], [1, 4], [0, undefined], [0, undefined]],
      modified: [[0, undefined], [4, 10], [2, 5], [1, 1], [0, undefined]]
    },
    {
      frame: [null, -1],
      initial: [[0, undefined], [1, 1], [3, 6], [3, 6], [0, undefined]],
      modified: [[3, 9], [0, undefined], [2, 5], [2, 5], [0, undefined]]
    }
  ];

  for (const {frame, initial, modified} of cases) {
    const data = [
      {group: 'a', key: 0, v: 1},
      {group: 'a', key: 1, v: 2},
      {group: 'a', key: 1, v: 3},
      {group: 'a', key: 2, v: 4},
      {group: 'b', key: 0, v: 5}
    ];
    const errors = [],
          df = new Dataflow(),
          col = df.add(Collect),
          win = df.add(Window, {
            groupby: [field('group')],
            sort: compare('key'),
            frame,
            fields: [null, field('v')],
            ops: ['count', 'sum'],
            pulse: col
          }),
          out = df.add(Collect, {pulse: win}),
          values = () => out.value.map(d => [d.count, d.sum_v]);
    df.error = err => errors.push(err.message);

    df.pulse(col, changeset().insert(data)).run();
    t.deepEqual(errors, [], 'sorted partitions finish without errors');
    t.deepEqual(values(), initial, 'preserves peers and empty boundary frames');

    df.pulse(col, changeset().modify(data[0], 'key', 3)).run();
    t.deepEqual(errors, [], 'sort changes finish without errors');
    t.deepEqual(values(), modified, 'recomputes peers after sort changes');

    df.pulse(col, changeset().remove(() => true)).run();
    t.deepEqual(errors, [], 'empty partitions finish without errors');
    t.deepEqual(values(), [], 'removes all rows');

    df.pulse(col, changeset().insert({group: 'a', key: 0, v: 9})).run();
    t.deepEqual(errors, [], 'a reinserted singleton finishes without errors');
    t.deepEqual(values(), [[0, undefined]], 'singleton has an empty frame');
  }
  t.end();
});

tape('Window computes sorted lag with a following frame', t => {
  const data = Array.from({length: 24}, (_, i) => ({v: i})),
        errors = [],
        df = new Dataflow(),
        col = df.add(Collect),
        win = df.add(Window, {
          sort: compare('v', 'descending'),
          frame: [12, null],
          fields: [field('v')],
          ops: ['lag'],
          params: [12],
          pulse: col
        }),
        out = df.add(Collect, {pulse: win});
  df.error = err => errors.push(err.message);

  df.pulse(col, changeset().insert(data)).run();
  t.deepEqual(errors, [], 'lag finishes without comparing past the last row');
  t.deepEqual(out.value.map(d => d.lag_v), [
    12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
    null, null, null, null, null, null, null, null, null, null, null, null
  ], 'lag uses the sorted partition independently of the frame');
  t.end();
});

tape('Window computes cume_dist and ntile for peers of the first row', t => {
  const data = [
    {v: 1}, {v: 1}, {v: 2}, {v: 3}
  ];

  var df = new Dataflow(),
      col = df.add(Collect),
      win = df.add(Window, {
        sort: compare('v'),
        ops: ['cume_dist', 'ntile'],
        params: [null, 4],
        as: ['cume_dist', 'ntile'],
        pulse: col
      }),
      out = df.add(Collect, {pulse: win});

  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.deepEqual(d.map(_ => _.cume_dist), [0.5, 0.5, 0.75, 1]);
  t.deepEqual(d.map(_ => _.ntile), [2, 2, 3, 4]);
  t.end();
});
