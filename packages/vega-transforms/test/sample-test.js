import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dataflow, changeset, tupleid } from 'vega-dataflow';
import { collect as Collect, sample as Sample } from '../index.js';

test('Sample samples tuples without backing source', () => {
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
  assert.strictEqual(s.value.length, ns);
  assert.notDeepStrictEqual(s.value.length, data.slice(0, ns));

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
  assert.strictEqual(s.value.length, ns);
  assert.deepStrictEqual(s.pulse.mod, [inTuple]);

  // -- remove half of sample, no backing source
  map = {};
  const rems = s.value.slice(0, 10);
  rems.forEach(t => { map[tupleid(t)] = 1; });
  df.pulse(s, changeset().remove(rems)).run();
  assert.strictEqual(s.value.length, ns - 10);
  assert.strictEqual(s.value.some(t => map[tupleid(t)]), false);
});

test('Sample samples tuples with backing source', () => {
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
  assert.strictEqual(s.value.length, ns);
  assert.notDeepStrictEqual(s.value.length, data.slice(0, ns));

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
  assert.strictEqual(s.value.length, ns);
  assert.deepStrictEqual(s.pulse.mod, [inTuple]);

  // -- remove half of sample, with backing source
  df.pulse(c, changeset().remove(s.value.slice())).run();
  assert.strictEqual(s.value.length, ns);
});
