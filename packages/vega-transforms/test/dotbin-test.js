import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, dotbin as DotBin} from '../index.js';

tape('DotBin assigns dot plot bin positions', t => {
  const data = [
    {key: 'a', value: 1},
    {key: 'a', value: 1},
    {key: 'a', value: 2},
    {key: 'a', value: 4},
    {key: 'b', value: 3},
    {key: 'b', value: 5},
    {key: 'b', value: 5.5}
  ];

  var df = new Dataflow(),
      gb = df.add([]),
      c0 = df.add(Collect),
      db = df.add(DotBin, {
        field: field('value'),
        groupby: gb,
        step: 1.5,
        pulse: c0,
        as: 'x'
      });

  // Insert data
  df.pulse(c0, changeset().insert(data)).run();
  t.equal(db.pulse.add.length, 7);
  t.equal(db.pulse.rem.length, 0);
  t.equal(db.pulse.mod.length, 0);

  let d = c0.value;
  t.deepEqual(d[0], {key: 'a', value: 1, x: 1.5});
  t.deepEqual(d[1], {key: 'a', value: 1, x: 1.5});
  t.deepEqual(d[2], {key: 'a', value: 2, x: 1.5});
  t.deepEqual(d[3], {key: 'a', value: 4, x: 3.5});
  t.deepEqual(d[4], {key: 'b', value: 3, x: 3.5});
  t.deepEqual(d[5], {key: 'b', value: 5, x: 5.25});
  t.deepEqual(d[6], {key: 'b', value: 5.5, x: 5.25});

  // Add groupby field
  df.update(gb, [field('key')]).run();
  t.equal(db.pulse.add.length, 0);
  t.equal(db.pulse.rem.length, 0);
  t.equal(db.pulse.mod.length, 7);

  d = c0.value;
  t.deepEqual(d[0], {key: 'a', value: 1, x: 1.5});
  t.deepEqual(d[1], {key: 'a', value: 1, x: 1.5});
  t.deepEqual(d[2], {key: 'a', value: 2, x: 1.5});
  t.deepEqual(d[3], {key: 'a', value: 4, x: 4});
  t.deepEqual(d[4], {key: 'b', value: 3, x: 3});
  t.deepEqual(d[5], {key: 'b', value: 5, x: 5.25});
  t.deepEqual(d[6], {key: 'b', value: 5.5, x: 5.25});

  // Remove values
  df.pulse(c0, changeset().remove(t => t.value == 2 || t.value == 5.5)).run();
  t.equal(db.pulse.add.length, 0);
  t.equal(db.pulse.rem.length, 2);
  t.equal(db.pulse.mod.length, 5); // reflow: non-adds/rems should be in mod

  d = c0.value;
  t.deepEqual(d[0], {key: 'a', value: 1, x: 1});
  t.deepEqual(d[1], {key: 'a', value: 1, x: 1});
  t.deepEqual(d[2], {key: 'a', value: 4, x: 4});
  t.deepEqual(d[3], {key: 'b', value: 3, x: 3});
  t.deepEqual(d[4], {key: 'b', value: 5, x: 5});

  t.end();
});

tape('DotBin rebalances neighboring stacks as data changes', t => {
  const df = new Dataflow(),
        input = df.add(Collect),
        smooth = df.add(true),
        data = [1, 2, 1, 1, 0, 1, 1].map(value => ({value})),
        extra = [{value: 2}, {value: 2}];

  df.add(DotBin, {
    field: field('value'),
    step: 1,
    smooth,
    pulse: input
  });

  function heights() {
    const counts = [0, 0, 0];
    for (const d of input.value) ++counts[d.bin];
    return counts;
  }

  df.pulse(input, changeset().insert(data)).run();
  t.deepEqual(heights(), [3, 2, 2]);
  df.pulse(input, changeset().insert(extra)).run();
  t.deepEqual(heights(), [3, 3, 3]);
  df.update(smooth, false).run();
  t.deepEqual(heights(), [1, 5, 3]);
  df.update(smooth, true).run();
  df.pulse(input, changeset().remove(extra)).run();
  t.deepEqual(heights(), [3, 2, 2]);
  t.end();
});

tape('DotBin handles empty input', t => {
  const errors = [];

  var df = new Dataflow().logger({
        level() {},
        error: err => errors.push(err),
        warn() {},
        info() {},
        debug() {}
      }),
      c0 = df.add(Collect),
      db = df.add(DotBin, {
        field: field('value'),
        step: 1,
        pulse: c0,
        as: 'x'
      });

  // Run with no data
  df.run();
  t.deepEqual(errors, []);
  t.deepEqual(c0.value, []);

  // Insert data, then remove all of it
  const data = [{value: 1}, {value: 3}];
  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(c0.value, [{value: 1, x: 1}, {value: 3, x: 3}]);

  df.pulse(c0, changeset().remove(data)).run();
  t.deepEqual(errors, []);
  t.deepEqual(c0.value, []);
  t.equal(db.pulse.rem.length, 2);

  t.end();
});
