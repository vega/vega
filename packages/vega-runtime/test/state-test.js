import tape from 'tape';
import { Dataflow } from 'vega-dataflow';
import * as transforms from 'vega-transforms';
import * as runtime from '../index.js';

const all = () => true;

const values = () => [
  {k: 'a', v: 1},
  {k: 'b', v: 2},
  {k: 'a', v: 3}
];

// Top-level signals and data, plus a Facet whose subflow defines a
// subcontext-local signal (one subcontext is forked per facet key).
function spec(data) {
  return {operators: [
    {id: 0, type: 'Operator', value: 5, signal: 'size'},
    {id: 1, type: 'Operator', update: {code: '2 * _.size'},
      params: {size: {$ref: 0}}, signal: 'double'},
    {id: 2, type: 'Operator', update: {code: '2 * _.double'},
      params: {double: {$ref: 1}}, signal: 'quad'},
    {id: 3, type: 'Collect', value: {$ingest: data},
      data: {table: ['input']}},
    {id: 4, type: 'Extent', params: {field: {$field: 'v'}, pulse: {$ref: 3}}},
    {id: 5, type: 'Collect', value: {$ingest: [{n: 1}]},
      data: {aux: ['input']}},
    {id: 6, type: 'Facet', params: {
      key: {$field: 'k'},
      pulse: {$ref: 3},
      subflow: {$subflow: {operators: [
        {id: 7, type: 'Collect'},
        {id: 8, type: 'Operator', value: 'init', signal: 'local'}
      ]}}
    }}
  ]};
}

function setup(data) {
  const df = new Dataflow(),
        ctx = runtime.context(df, transforms).parse(spec(data || values()));
  df.run();
  return {df, ctx};
}

function sig(ctx, name) {
  return ctx.signals[name].value;
}

function vs(ctx, name) {
  return ctx.data[name].input.value.map(t => t.v);
}

tape('Context getState exports signals and data selected by predicates', t => {
  const {ctx} = setup(),
        signalArgs = [],
        dataArgs = [];

  const state = ctx.getState({
    signals: (name, op) => {
      signalArgs.push([name, op]);
      return name !== 'quad';
    },
    data: (name, dataset) => {
      dataArgs.push([name, dataset]);
      return name === 'table';
    },
    recurse: false
  });

  // predicates receive the name and the backing operator / dataset
  t.deepEqual(signalArgs.map(_ => _[0]).sort(), ['double', 'quad', 'size']);
  signalArgs.forEach(([name, op]) => t.equal(op, ctx.signals[name]));
  t.deepEqual(dataArgs.map(_ => _[0]).sort(), ['aux', 'table']);
  dataArgs.forEach(([name, ds]) => t.equal(ds, ctx.data[name]));

  // only accepted entries are exported, using current values
  t.deepEqual(state.signals, {size: 5, double: 10});
  t.deepEqual(Object.keys(state.data), ['table']);
  t.deepEqual(state.data.table.map(t => t.v), [1, 2, 3]);

  // omitted options produce no corresponding state entries
  t.deepEqual(ctx.getState({recurse: false}), {});
  t.deepEqual(Object.keys(ctx.getState({signals: all, recurse: false})), ['signals']);

  t.end();
});

tape('Context getState recurses into subcontexts unless recurse is false', t => {
  const {df, ctx} = setup(),
        subs = ctx.subcontext;

  t.equal(subs.length, 2); // one subcontext per facet key
  df.update(subs[0].signals.local, 'first');
  df.update(subs[1].signals.local, 'second');
  df.run();

  const state = ctx.getState({signals: all, data: all});

  t.deepEqual(state.signals, {size: 5, double: 10, quad: 20});
  // subcontexts export only their own signals and data,
  // not those inherited from the parent context
  t.deepEqual(state.subcontext, [
    {signals: {local: 'first'}, data: {}},
    {signals: {local: 'second'}, data: {}}
  ]);

  // recurse defaults to true, but can be disabled
  t.notOk('subcontext' in ctx.getState({signals: all, recurse: false}));

  // a context without subcontexts exports no subcontext entry
  t.notOk('subcontext' in subs[0].getState({signals: all}));

  t.end();
});

tape('Context setState restores saved signals and data after inserts and removals', t => {
  const {df, ctx} = setup(),
        extent = ctx.nodes[4],
        tuples = ctx.data.table.input.value.slice(),
        subs = ctx.subcontext;

  df.update(subs[0].signals.local, 'saved');
  df.run();

  const state = ctx.getState({signals: all, data: all});

  // mutate signals (top-level and subcontext) and data
  df.update(ctx.signals.size, 7);
  df.update(subs[0].signals.local, 'mutated');
  df.pulse(ctx.data.table.input, df.changeset()
    .remove(tuples[0])
    .insert({k: 'c', v: 100}));
  df.run();

  t.deepEqual([sig(ctx, 'size'), sig(ctx, 'double'), sig(ctx, 'quad')], [7, 14, 28]);
  t.deepEqual(vs(ctx, 'table'), [2, 3, 100]);
  t.deepEqual(extent.value, [2, 100]);
  t.equal(subs[0].signals.local.value, 'mutated');

  // restore saved state
  ctx.setState(state);
  df.run();

  t.deepEqual([sig(ctx, 'size'), sig(ctx, 'double'), sig(ctx, 'quad')], [5, 10, 20]);
  t.equal(subs[0].signals.local.value, 'saved');
  t.equal(subs[1].signals.local.value, 'init');

  // data input is replaced by the saved values,
  // and downstream operators are re-evaluated
  const restored = ctx.data.table.input.value;
  t.equal(restored.length, tuples.length);
  t.deepEqual(restored.map(t => t.v).sort(), [1, 2, 3]);
  t.deepEqual(extent.value, [1, 3]);

  // untouched data set remains intact
  t.deepEqual(ctx.data.aux.input.value.map(t => t.n), [1]);

  t.end();
});

tape('Context setState restores state that was serialized to JSON', t => {
  const {df, ctx} = setup(),
        extent = ctx.nodes[4];

  const json = JSON.stringify(ctx.getState({signals: all, data: all}));

  df.update(ctx.signals.size, 1);
  df.pulse(ctx.data.table.input, df.changeset()
    .remove(() => true)
    .insert([{k: 'z', v: -10}]));
  df.run();
  t.deepEqual(vs(ctx, 'table'), [-10]);

  ctx.setState(JSON.parse(json));
  df.run();

  t.equal(sig(ctx, 'size'), 5);
  t.equal(sig(ctx, 'double'), 10);
  t.deepEqual(
    ctx.data.table.input.value.map(({k, v}) => ({k, v})),
    values()
  );
  t.deepEqual(extent.value, [1, 3]);

  t.end();
});

// Intended design: state.js restores signals via df.update(op, value,
// {skip: true}), so View#setState can reinstate saved signal values
// without their update expressions immediately overwriting them.
tape('Context setState restores signals without re-running their update functions', t => {
  const {df, ctx} = setup();

  ctx.setState({signals: {double: 99}});
  df.run();

  // restored value is kept rather than recomputed from 'size' ...
  t.equal(sig(ctx, 'size'), 5);
  t.equal(sig(ctx, 'double'), 99);
  // ... but dependent operators are re-evaluated
  t.equal(sig(ctx, 'quad'), 198);

  // the skip applies only once: later upstream changes recompute as usual
  df.update(ctx.signals.size, 6).run();
  t.equal(sig(ctx, 'double'), 12);
  t.equal(sig(ctx, 'quad'), 24);

  t.end();
});

tape('Context setState ignores subcontext states without a matching subcontext', t => {
  const {df, ctx} = setup();

  t.equal(ctx.subcontext.length, 2);
  t.doesNotThrow(() => ctx.setState({subcontext: [
    {signals: {local: 'x'}},
    {signals: {local: 'y'}},
    {signals: {local: 'z'}}
  ]}));
  df.run();

  t.deepEqual(ctx.subcontext.map(s => s.signals.local.value), ['x', 'y']);

  t.end();
});

// Known bug: setState throws a TypeError reading ctx.subcontext[i] when the context has no subcontexts. Remove {todo: true} once fixed.
tape('Context setState ignores subcontext states when the context has no subcontexts', {todo: true}, t => {
  // with no input tuples the Facet forks no subcontexts
  const {df, ctx} = setup([]);
  t.notOk(ctx.subcontext && ctx.subcontext.length);

  t.doesNotThrow(() => ctx.setState({
    signals: {size: 7},
    subcontext: [{signals: {local: 'x'}}]
  }));
  df.run();

  t.equal(sig(ctx, 'size'), 7);

  t.end();
});
