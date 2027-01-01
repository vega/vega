import tape from 'tape';
import { Dataflow, changeset, tupleid } from 'vega-dataflow';
import { random, setRandom } from 'vega-statistics';
import { collect as Collect, sample as Sample } from '../index.js';

tape('Sample samples tuples without backing source', t => {
  var n = 100,
      ns = 20,
      data = Array(n),
      map = {},
      i, tid;

  for (i=0; i<n; ++i) data[i] = {v:Math.random()};

  var df = new Dataflow(),
      s = df.add(Sample, {size:ns});

  // -- initial sample
  df.pulse(s, changeset().insert(data)).run();
  t.equal(s.value.length, ns);
  t.notDeepEqual(s.value.length, data.slice(0, ns));

  // -- modify tuple in and out sample, check propagation
  s.value.forEach(t => { map[tupleid(t)] = 1; });
  const inTuple = s.value[0];
  let outTuple = null;

  for (i=0; i<n; ++i) {
    tid = data[i];
    if (!map[tupleid(tid)]) { outTuple = tid; break; }
  }

  df.pulse(s, changeset()
    .modify(inTuple, 'v', -1)
    .modify(outTuple, 'v', -1)).run();
  t.equal(s.value.length, ns);
  t.deepEqual(s.pulse.mod, [inTuple]);

  // -- remove half of sample, no backing source
  map = {};
  const rems = s.value.slice(0, 10);
  rems.forEach(t => { map[tupleid(t)] = 1; });
  df.pulse(s, changeset().remove(rems)).run();
  t.equal(s.value.length, ns - 10);
  t.equal(s.value.some(t => map[tupleid(t)]), false);

  t.end();
});

tape('Sample samples tuples with backing source', t => {
  var n = 100,
    ns = 20,
    data = Array(n),
    map = {},
    i, tid;

  for (i=0; i<n; ++i) data[i] = {v:Math.random()};

  var df = new Dataflow(),
      c = df.add(Collect),
      s = df.add(Sample, {size:ns, pulse:c});

  // -- initial sample
  df.pulse(c, changeset().insert(data)).run();
  t.equal(s.value.length, ns);
  t.notDeepEqual(s.value.length, data.slice(0, ns));

  // -- modify tuple in and out sample, check propagation
  s.value.forEach(t => { map[tupleid(t)] = 1; });
  const inTuple = s.value[0];
  let outTuple = null;

  for (i=0; i<n; ++i) {
    tid = data[i];
    if (!map[tupleid(tid)]) { outTuple = tid; break; }
  }

  df.pulse(c, changeset()
    .modify(inTuple, 'v', -1)
    .modify(outTuple, 'v', -1)).run();
  t.equal(s.value.length, ns);
  t.deepEqual(s.pulse.mod, [inTuple]);

  // -- remove half of sample, with backing source
  df.pulse(c, changeset().remove(s.value.slice())).run();
  t.equal(s.value.length, ns);

  t.end();
});

tape('Sample counts insertions once when replenishing from the source', t => {
  const df = new Dataflow(),
        c = df.add(Collect),
        s = df.add(Sample, {size: 3, pulse: c}),
        data = [{v: 1}, {v: 2}, {v: 3}];

  df.pulse(c, changeset().insert(data.slice(0, 2))).run();
  df.pulse(c, changeset().remove(data[0]).insert(data[2])).run();

  t.deepEqual(s.value, data.slice(1));
  t.deepEqual(s.pulse.add, [data[2]]);
  t.equal(s.count, 2);
  t.end();
});

tape('Sample draws replacements from the unsampled tuples', t => {
  const df = new Dataflow(),
        c = df.add(Collect),
        s = df.add(Sample, {size: 2, pulse: c}),
        data = [{v: 1}, {v: 2}, {v: 3}, {v: 4}],
        previous = random;

  try {
    setRandom(() => 0.9); // keep the first two tuples
    df.pulse(c, changeset().insert(data)).run();

    // One slot for two candidates. The second replaces the first with probability 1/2.
    setRandom(() => 0.25);
    df.pulse(c, changeset().remove(data[0])).run();
    t.deepEqual(s.value, [data[1], data[3]]);
  } finally {
    setRandom(previous);
  }
  t.end();
});
