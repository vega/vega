import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, impute as Impute} from '../index.js';

function imputed(params, rows) {
  const df = new Dataflow(),
        co = df.add(Collect),
        im = df.add(Impute, {method: 'value', value: -1, pulse: co, ...params});
  df.pulse(co, changeset().insert(rows)).run();
  return im.value;
}

tape('Impute writes __proto__ output fields as own data properties', t => {
  const value = {sentinel: 1},
        cases = {
          field: imputed({field: field('__proto__'), key: field('k'), keyvals: [1], value},
            [{k: 0}]),
          key: imputed({field: field('v'), key: field('__proto__'), keyvals: [value]},
            [{['__proto__']: 0, v: 1}]),
          groupby: imputed({field: field('v'), key: field('k'), keyvals: [1],
            groupby: [field('__proto__')]}, [{['__proto__']: value, v: 1, k: 0}])
        };

  for (const [name, tuples] of Object.entries(cases)) {
    t.equal(tuples.length, 1, name);
    t.equal(Object.getPrototypeOf(tuples[0]), Object.prototype, name);
    t.deepEqual(Object.getOwnPropertyDescriptor(tuples[0], '__proto__'),
      {value, enumerable: true, writable: true, configurable: true}, name);
  }
  t.end();
});

const PROTO_NAMES = ['constructor', '__proto__', 'toString'];

const SHARED = [Object.prototype, Object, Function.prototype, Array.prototype];

function snapshotShared() {
  return SHARED.map(o => Object.getOwnPropertyNames(o).sort());
}

// Remove anything a failing run added to shared built-ins.
function cleanupShared(before) {
  SHARED.forEach((o, i) => {
    for (const k of Object.getOwnPropertyNames(o)) {
      if (!before[i].includes(k)) delete o[k];
    }
  });
}

tape('Impute groups rows whose groupby values match Object.prototype names', t => {
  const before = snapshotShared();
  try {
    const rows = PROTO_NAMES.map(c => ({x: 0, y: 1, c})).concat([{x: 1, y: 2, c: 'plain'}]),
          tuples = imputed({field: field('y'), key: field('x'), groupby: [field('c')]}, rows);

    t.deepEqual(tuples.map(d => [d.c, d.x, d.y]), [
      ['constructor', 1, -1],
      ['__proto__', 1, -1],
      ['toString', 1, -1],
      ['plain', 0, -1]
    ]);
    t.deepEqual(snapshotShared(), before);
  } finally {
    cleanupShared(before);
  }
  t.end();
});

tape('Impute uses key values that match Object.prototype names', t => {
  const before = snapshotShared();
  try {
    const rows = PROTO_NAMES.map(x => ({x, y: 1, c: 'a'})).concat([{x: 'plain', y: 2, c: 'b'}]),
          tuples = imputed({field: field('y'), key: field('x'), groupby: [field('c')],
            keyvals: ['constructor', 'extra']}, rows);

    t.deepEqual(tuples.map(d => [d.c, d.x, d.y]), [
      ['a', 'extra', -1],
      ['a', 'plain', -1],
      ['b', 'constructor', -1],
      ['b', 'extra', -1],
      ['b', '__proto__', -1],
      ['b', 'toString', -1]
    ]);
    t.deepEqual(snapshotShared(), before);
  } finally {
    cleanupShared(before);
  }
  t.end();
});

tape('Impute imputes missing tuples', t => {
  const data = [
    {'x': 0, 'y': 28, 'c':0},
    {'x': 0, 'y': 55, 'c':1},
    {'x': 1, 'y': 43, 'c':0}
  ];

  var x = field('x'),
      y = field('y'),
      c = field('c'),
      df = new Dataflow(),
      m  = df.add('value'),
      co = df.add(Collect),
      im = df.add(Impute, {
        field: y,
        method: m,
        value: -1,
        groupby: [c],
        key: x,
        pulse: co
      });

  df.pulse(co, changeset().insert(data)).run();

  let p = im.pulse;
  t.equal(p.add.length, 4);
  t.equal(p.add[3].c, 1);
  t.equal(p.add[3].x, 1);
  t.equal(p.add[3].y, -1);

  ['min', 'max', 'mean', 'median'].forEach(method => {
    df.update(m, method).run();
    p = im.pulse;
    t.equal(p.rem.length, 1);
    t.equal(p.add.length, 1);
    t.equal(p.add[0].c, 1);
    t.equal(p.add[0].x, 1);
    t.equal(p.add[0].y, 55);
  });

  t.end();
});

tape('Impute imputes missing tuples for provided domain', t => {
  const data = [
    {c: 0, x: 0, y: 28},
    {c: 1, x: 0, y: 55},
    {c: 0, x: 1, y: 43},
    {c: 0, x: 2, y: -1},
    {c: 0, x: 3, y: -1},
    {c: 1, x: 2, y: -1},
    {c: 1, x: 3, y: -1},
    {c: 1, x: 1, y: -1}
  ];

  var x = field('x'),
      y = field('y'),
      c = field('c'),
      df = new Dataflow(),
      m  = df.add('value'),
      co = df.add(Collect),
      im = df.add(Impute, {
        field: y,
        method: m,
        value: -1,
        groupby: [c],
        key: x,
        keyvals: [2, 3],
        pulse: co
      });

  df.pulse(co, changeset().insert(data.slice(0, 3))).run();

  const p = im.pulse;
  t.equal(p.add.length, 8);
  for (let i=0; i<data.length; ++i) {
    t.equal(p.add[i].c, data[i].c);
    t.equal(p.add[i].x, data[i].x);
    t.equal(p.add[i].y, data[i].y);
  }

  t.end();
});

tape('Impute imputes missing tuples without groupby', t => {
  const data = [
    {x: 0, y: 28},
    {x: 1, y: 43},
    {x: 2, y: -1},
    {x: 3, y: -1}
  ];

  var x = field('x'),
      y = field('y'),
      df = new Dataflow(),
      m  = df.add('value'),
      co = df.add(Collect),
      im = df.add(Impute, {
        field: y,
        method: m,
        value: -1,
        key: x,
        keyvals: [2, 3],
        pulse: co
      });

  df.pulse(co, changeset().insert(data.slice(0, 2))).run();

  const p = im.pulse;
  t.equal(p.add.length, 4);
  for (let i=0; i<data.length; ++i) {
    t.equal(p.add[i].c, data[i].c);
    t.equal(p.add[i].x, data[i].x);
    t.equal(p.add[i].y, data[i].y);
  }

  t.end();
});

tape('Impute keeps comma-containing group values separate', t => {
  const df = new Dataflow(),
        co = df.add(Collect),
        im = df.add(Impute, {
          field: field('y'),
          method: 'mean',
          groupby: [field('a'), field('b')],
          key: field('x'),
          pulse: co
        });

  df.pulse(co, changeset().insert([
    {a: 'a,b', b: 'c', x: 0, y: 10},
    {a: 'a', b: 'b,c', x: 1, y: 20}
  ])).run();

  t.deepEqual(im.pulse.add.slice(2).map(d => [d.a, d.b, d.x, d.y]), [
    ['a,b', 'c', 1, 10],
    ['a', 'b,c', 0, 20]
  ]);
  t.end();
});
