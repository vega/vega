import tape from 'tape';
import * as vega from '../index.js';

const {ADD, REM, MOD, ALL, REFLOW, SOURCE, NO_SOURCE, NO_FIELDS} = vega.Pulse.prototype;

function tuples(...values) {
  return values.map(v => vega.ingest({v}));
}

function visited(pulse, flags) {
  const out = [];
  pulse.visit(flags, t => out.push(t.v));
  return out;
}

const vals = array => array.map(t => t.v);

tape('Pulse fork copies requested tuple sets, source and fields', t => {
  const df = new vega.Dataflow(),
        src = tuples(1, 2, 3, 4),
        p = new vega.Pulse(df, 5, 'enter');

  p.source = src;
  p.add = [src[0]];
  p.rem = [src[1]];
  p.mod = [src[2]];
  p.modifies('v').clean(true);

  const f = p.fork(ADD | MOD);
  t.equal(f.dataflow, df);
  t.equal(f.stamp, 5);
  t.equal(f.encode, 'enter');
  t.equal(f.add, p.add);   // requested sets are shared by reference
  t.equal(f.mod, p.mod);
  t.deepEqual(f.rem, []);  // others start empty
  t.equal(f.source, src);
  t.deepEqual(f.fields, {v: true});
  t.equal(f.clean(), true);

  const g = p.fork(NO_SOURCE | NO_FIELDS);
  t.deepEqual([g.add, g.rem, g.mod], [[], [], []]);
  t.equal(g.source, null);
  t.equal(g.fields, null);

  t.end();
});

tape('Pulse filters compose conjunctively and are applied by materialize', t => {
  const p = new vega.Pulse(new vega.Dataflow(), 1);
  p.add = tuples(1, 2, 3, 4, 5, 6);
  p.source = tuples(7, 8, 9);

  p.filter(ADD, t => t.v > 2 ? t : null)
   .filter(ADD, t => t.v % 2 ? null : t)
   .filter(SOURCE, t => t.v !== 8 ? t : null);

  t.deepEqual(visited(p, ADD), [4, 6]);
  t.deepEqual(visited(p, SOURCE), [7, 9]);

  p.materialize(ADD);
  t.deepEqual(vals(p.add), [4, 6]);
  t.equal(p.source.length, 3); // only requested sets are materialized

  p.materialize(SOURCE);
  t.deepEqual(vals(p.source), [7, 9]);

  // materialized pulses visit the same tuples as before
  t.deepEqual(visited(p, ADD), [4, 6]);
  t.deepEqual(visited(p, SOURCE), [7, 9]);

  t.end();
});

tape('Pulse clone materializes filtered sets into independent arrays', t => {
  const src = tuples(1, 2, 3, 4),
        p = new vega.Pulse(new vega.Dataflow(), 2);

  p.source = src;
  p.add = [src[0], src[1]];
  p.rem = [src[2]];
  p.mod = [src[3]];
  p.filter(ADD, t => t.v === 1 ? t : null);
  p.filter(SOURCE, t => t.v < 4 ? t : null);

  const c = p.clone();
  t.equal(c.stamp, 2);
  t.deepEqual(vals(c.add), [1]);
  t.deepEqual(vals(c.rem), [3]);
  t.deepEqual(vals(c.mod), [4]);
  t.deepEqual(vals(c.source), [1, 2, 3]);

  // mutating the clone does not affect the original
  c.rem.push(src[0]);
  c.mod.length = 0;
  t.deepEqual(vals(p.rem), [3]);
  t.deepEqual(vals(p.mod), [4]);

  // the original keeps its unmaterialized arrays and filters
  t.equal(p.add.length, 2);
  t.equal(p.source, src);
  t.deepEqual(visited(p, ADD), [1]);
  t.deepEqual(visited(p, SOURCE), [1, 2, 3]);

  t.end();
});

tape('Pulse addAll returns a pulse that adds every source tuple', t => {
  const df = new vega.Dataflow(),
        src = tuples(1, 2, 3);

  // reused when there is no backing source
  const empty = new vega.Pulse(df, 3);
  t.equal(empty.addAll(), empty);

  // reused when all source tuples are already added
  const full = new vega.Pulse(df, 3);
  full.source = src;
  full.add = src.slice();
  t.equal(full.addAll(), full);

  // otherwise, a new pulse adds the full source and drops rem/mod
  const p = new vega.Pulse(df, 3, 'update');
  p.source = src;
  p.add = [src[2]];
  p.rem = tuples(9);
  p.mod = [src[0]];

  const a = p.addAll();
  t.notEqual(a, p);
  t.equal(a.stamp, 3);
  t.equal(a.encode, 'update');
  t.deepEqual(vals(a.add), [1, 2, 3]);
  t.deepEqual(a.rem, []);
  t.deepEqual(a.mod, []);
  t.equal(a.source, src);
  // the original pulse is unchanged
  t.deepEqual(vals(p.add), [3]);
  t.deepEqual(vals(p.rem), [9]);

  // removals alone also require a new pulse, which ignores them (#2769)
  const r = new vega.Pulse(df, 3);
  r.source = src;
  r.add = src.slice();
  r.rem = tuples(8);
  const ra = r.addAll();
  t.notEqual(ra, r);
  t.deepEqual(vals(ra.add), [1, 2, 3]);
  t.deepEqual(ra.rem, []);

  t.end();
});

tape('Pulse reflow marks source tuples that are not added as modified', t => {
  const df = new vega.Dataflow(),
        src = tuples(1, 2, 3);

  const p = new vega.Pulse(df, 1);
  p.source = src;
  p.add = [src[1]];

  // forked reflow leaves the original untouched
  const r = p.reflow(true);
  t.notEqual(r, p);
  t.deepEqual(p.mod, []);
  t.deepEqual(visited(r, ADD), [2]);
  t.deepEqual(visited(r, MOD), [1, 3]);

  // in-place reflow
  t.equal(p.reflow(), p);
  t.deepEqual(visited(p, MOD), [1, 3]);

  // with no added tuples, all source tuples are modified
  const q = new vega.Pulse(df, 1);
  q.source = src;
  t.deepEqual(visited(q.reflow(), MOD), [1, 2, 3]);

  // nothing to reflow if all source tuples were added
  const f = new vega.Pulse(df, 1);
  f.source = src;
  f.add = src.slice();
  t.deepEqual(f.reflow().mod, []);

  t.end();
});

tape('Pulse visit handles REFLOW and SOURCE flags', t => {
  const df = new vega.Dataflow(),
        src = tuples(1, 2, 3, 4),
        removed = tuples(5);

  // REFLOW visits source tuples not in add or mod
  const p = new vega.Pulse(df, 1);
  p.source = src;
  p.add = [src[0]];
  p.mod = [src[1]];
  p.rem = removed;
  t.deepEqual(visited(p, REFLOW), [3, 4]);
  t.deepEqual(visited(p, ALL | REFLOW).sort((a, b) => a - b), [1, 2, 3, 4, 5]);

  // with no add or mod tuples, REFLOW visits the source,
  // applying its SOURCE filter
  const q = new vega.Pulse(df, 1);
  q.source = src;
  q.filter(SOURCE, t => t.v !== 2 ? t : null);
  t.deepEqual(visited(q, REFLOW), [1, 3, 4]);

  // if add and mod cover the source, REFLOW visits nothing extra
  const c = new vega.Pulse(df, 1);
  c.source = src;
  c.add = src.slice(0, 2);
  c.mod = src.slice(2);
  t.deepEqual(visited(c, REFLOW), []);

  // SOURCE visits only the backing source, ignoring other flags
  t.deepEqual(visited(p, SOURCE | ADD | MOD), [1, 2, 3, 4]);

  t.end();
});

tape('Pulse changed and modified report tuple and field changes', t => {
  const p = new vega.Pulse(new vega.Dataflow(), 1);
  t.notOk(p.changed());

  p.rem = tuples(1);
  t.ok(p.changed());
  t.ok(p.changed(REM));
  t.notOk(p.changed(ADD | MOD));

  p.modifies('a').modifies(['b', 'c']);
  // field modifications only count when mod tuples exist, unless nomod
  t.notOk(p.modified('a'));
  t.ok(p.modified('a', true));

  p.mod = tuples(2);
  t.ok(p.modified());
  t.ok(p.modified('b'));
  t.ok(p.modified(['x', 'c']));
  t.notOk(p.modified('x'));
  t.notOk(p.modified(['x', 'y']));

  // without any marked fields, nothing is modified
  const q = new vega.Pulse(new vega.Dataflow(), 1);
  q.mod = tuples(3);
  t.notOk(q.modified());
  t.notOk(q.modified('a', true));

  t.end();
});
