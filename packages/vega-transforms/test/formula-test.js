import tape from 'tape';
import {accessor, field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, formula as Formula} from '../index.js';

tape('Formula extends tuples', t => {
  const data = [
    {'id': 1, 'value': 'foo'},
    {'id': 3, 'value': 'bar'},
    {'id': 5, 'value': 'baz'}
  ];

  var df = new Dataflow(),
      x  = field('x'),
      y  = field('y'),
      f0 = accessor(t => t.id * 2, ['id']),
      f1 = accessor(t => t.value[0], ['value']),
      c0 = df.add(Collect),
      fa = df.add(Formula, {expr:f0, as:'x', pulse:c0}),
      fb = df.add(Formula, {expr:f1, as:'y', pulse:fa});

  // add data
  df.pulse(c0, changeset().insert(data)).run();
  t.equal(fb.pulse.add.length, 3);
  t.deepEqual(c0.value.map(x), [2, 6, 10]);
  t.deepEqual(c0.value.map(y), ['f', 'b', 'b']);

  // modify data
  df.pulse(c0, changeset()
    .modify(data[0], 'value', 'doo')
    .modify(data[0], 'id', '2'))
    .run();
  t.equal(fb.pulse.mod.length, 1);
  t.deepEqual(c0.value.map(x), [4, 6, 10]);
  t.deepEqual(c0.value.map(y), ['d', 'b', 'b']);

  t.end();
});

tape('Formula updates tuples modified on any field for dynamic field access', t => {
  const data = [
    {'a': 1, 'key': 'a'},
    {'a': 2, 'key': 'a'}
  ];

  var df = new Dataflow(),
      c0 = df.add(Collect),
      // a computed key resolves the field at runtime, so the
      // accessor reports a wildcard dependency on all fields
      f0 = accessor(t => t[t.key] * 2, ['*']),
      fa = df.add(Formula, {expr:f0, as:'b', pulse:c0});

  // add data
  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(c0.value.map(t => t.b), [2, 4]);

  // modify the field referenced only through the computed key
  df.pulse(c0, changeset().modify(data[0], 'a', 5)).run();
  t.equal(fa.pulse.mod.length, 1);
  t.deepEqual(c0.value.map(t => t.b), [10, 4]);

  t.end();
});
