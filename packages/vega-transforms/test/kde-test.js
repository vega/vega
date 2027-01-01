import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, kde as KDE} from '../index.js';

tape('KDE computes kernel density estimates', t => {
  const data = [
    {k:'a', v:1}, {k:'a', v:2}, {k:'a', v:2}, {k:'a', v:3},
    {k:'b', v:1}, {k:'b', v:1}, {k:'b', v:2}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {
        groupby: [key],
        cumulative: true,
        steps: 10,
        field: val,
        pulse: col
      }),
      out = df.add(Collect, {pulse: kde});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, 22);
  t.equal(d[10].k, 'a');
  t.equal(d[10].value, 3);
  t.ok(d[10].density > 0.8);
  t.equal(d[21].k, 'b');
  t.equal(d[21].value, 2);
  t.ok(d[21].density > 0.8);

  t.end();
});

tape('KDE computes estimates with shared configurations', t => {
  const data = [
    {k:'a', v:1}, {k:'a', v:2}, {k:'a', v:2}, {k:'a', v:3},
    {k:'b', v:1}, {k:'b', v:1}, {k:'b', v:2}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {
        groupby: [key],
        resolve: 'shared',
        maxsteps: 10,
        field: val,
        pulse: col
      }),
      out = df.add(Collect, {pulse: kde});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, 22);
  for (let i=0; i<11; ++i) {
    t.equal(d[i].value, d[i+11].value);
  }
  t.equal(d[21].value, 3, 'shared KDE samples past group b’s maximum unless clipping is requested');

  t.end();
});

tape('KDE clips shared estimates without losing alignment or off-grid endpoints', t => {
  const data = [
    {k:'a', v:0.1}, {k:'a', v:5.1},
    {k:'b', v:2.2}, {k:'b', v:8.2},
    {k:'c', v:3.3},
    {k:'outside', v:12}
  ];
  const df = new Dataflow(),
        col = df.add(Collect),
        clip = df.add(false),
        kde = df.add(KDE, {
          groupby: [field('k')],
          field: field('v'),
          extent: [0, 10],
          steps: 5,
          resolve: 'shared',
          bandwidth: 1,
          counts: true,
          clip,
          as: ['x', 'y'],
          pulse: col
        });

  df.pulse(col, changeset().insert(data)).run();
  const unclipped = kde.value;
  t.equal(unclipped.length, 24, 'clipping is not applied when disabled');

  df.update(clip, true).run();
  const xs = key => kde.value.filter(d => d.k === key).map(d => d.x);
  t.deepEqual(xs('a'), [0.1, 2, 2.2, 3.3, 4, 5.1], 'adds exact endpoints to the base grid');
  t.deepEqual(xs('b'), [2.2, 3.3, 4, 5.1, 6, 8, 8.2], 'overlap uses the same sample values');
  t.deepEqual(xs('c'), [3.3], 'retains a group narrower than the sampling interval');
  t.deepEqual(xs('outside'), [], 'does not emit samples from outside the explicit extent');

  const atFour = values => values.filter(d => d.x === 4 && d.k !== 'outside' && d.k !== 'c').map(d => d.y);
  t.deepEqual(atFour(kde.value), atFour(unclipped), 'clipping does not rescale density estimates');

  df.pulse(col, changeset().remove(data[1])).run();
  t.deepEqual(xs('a'), [0.1], 'updates group bounds when data changes');
  t.notOk(xs('b').includes(5.1), 'removes an endpoint that no longer contributes to the grid');
  t.end();
});

tape('KDE clips independent estimates to the intersection with the requested extent', t => {
  const df = new Dataflow(),
        col = df.add(Collect),
        kde = df.add(KDE, {
          groupby: [field('k')],
          field: field('v'),
          extent: [1, 6],
          resolve: 'independent',
          clip: true,
          bandwidth: 1,
          steps: 2,
          cumulative: true,
          pulse: col
        });

  df.pulse(col, changeset().insert([
    {k:'a', v:-1}, {k:'a', v:3}, {k:'b', v:5}, {k:'b', v:9},
    {k:'c', v:7}, {k:'c', v:8}, {k:'touching', v:6}, {k:'touching', v:7}
  ])).run();

  const xs = key => kde.value.filter(d => d.k === key).map(d => d.value);
  t.deepEqual(xs('a'), [1, 2, 3]);
  t.deepEqual(xs('b'), [5, 5.5, 6]);
  t.deepEqual(xs('c'), []);
  t.deepEqual(xs('touching'), [6], 'includes a boundary shared by both extents');
  t.ok(kde.value[2].density < 1, 'clipping does not renormalize the cumulative estimate');
  t.end();
});

tape('KDE uses numeric bounds when clipping numeric strings', t => {
  for (const resolve of ['independent', 'shared']) {
    const df = new Dataflow(),
          col = df.add(Collect),
          kde = df.add(KDE, {
            groupby: [field('k')],
            field: field('v'),
            resolve,
            clip: true,
            bandwidth: 1,
            steps: 2,
            pulse: col
          });

    df.pulse(col, changeset().insert([
      {k:'a', v:'2'}, {k:'a', v:'10'}, {k:'b', v:'3'}, {k:'b', v:'8'}
    ])).run();

    const xs = key => kde.value.filter(d => d.k === key).map(d => d.value);
    t.deepEqual(xs('a'), resolve === 'shared' ? [2, 3, 6, 8, 10] : [2, 6, 10],
      `${resolve}: picks numeric endpoints and emits numbers`);
    t.deepEqual(xs('b'), resolve === 'shared' ? [3, 6, 8] : [3, 5.5, 8],
      `${resolve}: samples the narrower group within its bounds`);
  }
  t.end();
});

tape('KDE computes unnormalized kernel density estimates', t => {
  const data = [
    {k:'a', v:1}, {k:'a', v:2}, {k:'a', v:2}, {k:'a', v:3},
    {k:'b', v:1}, {k:'b', v:1}, {k:'b', v:2}
  ];

  var key = field('k'),
      val = field('v'),
      df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {
        groupby: [key],
        cumulative: true,
        counts: true,
        steps: 10,
        field: val,
        pulse: col
      }),
      out = df.add(Collect, {pulse: kde});

  // -- test adds
  df.pulse(col, changeset().insert(data)).run();
  const d = out.value;
  t.equal(d.length, 22);
  t.equal(d[10].k, 'a');
  t.equal(d[10].value, 3);
  t.ok(d[10].density > 4 * 0.8);
  t.equal(d[21].k, 'b');
  t.equal(d[21].value, 2);
  t.ok(d[21].density > 3 * 0.8);

  t.end();
});

tape('KDE keeps its output as the pulse source when nothing changes', t => {
  const data = [{v:1}, {v:2}, {v:2}, {v:3}];

  var df = new Dataflow(),
      col = df.add(Collect),
      kde = df.add(KDE, {steps: 10, field: field('v'), pulse: col});

  df.pulse(col, changeset().insert(data)).run();
  const n = kde.value.length;
  df.pulse(col, changeset()).run();
  t.equal(kde.pulse.source, kde.value);
  t.equal(kde.pulse.source.length, n);

  t.end();
});
