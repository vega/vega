import tape from 'tape';
import vm from 'vm';
import { Dataflow, SCENEGRAPH_ITEM, ingest } from 'vega-dataflow';
import { Item } from 'vega-scenegraph';
import { modify } from '../index.js';

async function context(rows = [{a: 1}], {raw = false} = {}) {
  const dataflow = new Dataflow(),
        input = dataflow.add(raw ? rows : rows.map(ingest));
  await dataflow.runAsync();
  // stand-in for a collect operator, so the changeset sees the tuples
  input.pulse = {source: input.value};
  return {context: {dataflow, data: {d: {input}}}};
}

tape('modify accepts data for insert, remove and toggle', async t => {
  const ctx = await context();
  t.equal(modify.call(ctx, 'd', {a: 2}), 1);
  t.equal(modify.call(ctx, 'd', [{a: 3}, {a: 4}]), 1);
  t.equal(modify.call(ctx, 'd', null, true), 1);
  t.equal(modify.call(ctx, 'd', null, {a: 1}), 1);
  t.equal(modify.call(ctx, 'd', null, [ingest({a: 5})]), 1);
  t.equal(modify.call(ctx, 'd', null, null, {a: 6}), 1);
});

tape('modify refuses functions in insert, remove and toggle', async t => {
  const ctx = await context(),
        df = ctx.context.dataflow;
  let calls = 0;
  const fn = () => { ++calls; };

  t.throws(() => ingest(() => { ++calls; }), /plain objects or arrays/);
  t.throws(() => modify.call(ctx, 'd', fn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', [{a: 2}, fn]), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, fn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, [fn]), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, null, fn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, null, [fn]), /not a function/);

  // functions nested inside data values are inert and remain accepted
  t.equal(modify.call(ctx, 'd', [[fn]]), 1);
  t.equal(modify.call(ctx, 'd', {a: 7, fn}), 1);

  await df.touch(df.add(0)).runAsync();
  t.equal(calls, 0);
});

tape('modify refuses prototype objects and unsafe property names', async t => {
  const ctx = await context(),
        df = ctx.context.dataflow,
        tuple = ctx.context.data.d.input.value[0];

  // Stand-in for non-builtin class prototypes (e.g. Operator.prototype, DOM prototypes)
  class CustomClass {}

  // insert, remove, toggle must reject built-in and custom prototypes
  t.throws(() => modify.call(ctx, 'd', Object.prototype), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', [Array.prototype]), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', CustomClass.prototype), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, Object.prototype), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, [Array.prototype]), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, null, Object.prototype), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, null, [CustomClass.prototype]), /prototype objects/);

  // modify parameter must reject prototype targets and arrays of prototypes or functions
  t.throws(() => modify.call(ctx, 'd', null, null, null, Object.prototype, {a: 2}), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, [Array.prototype], {a: 2}), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, [() => {}], {a: 2}), /not a function/);

  // values must reject unsafe keys and prototype values
  const protoKeyObj = {};
  Object.defineProperty(protoKeyObj, '__proto__', {
    value: {polluted: true},
    enumerable: true,
    configurable: true
  });
  t.throws(() => modify.call(ctx, 'd', null, null, null, tuple, protoKeyObj), /invalid property name/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, tuple, {constructor: 'x'}), /invalid property name/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, tuple, {prototype: 'x'}), /invalid property name/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, tuple, {p: Object.prototype}), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, tuple, {p: [Array.prototype]}), /prototype objects/);

  // legitimate tuple modification still works
  t.equal(modify.call(ctx, 'd', null, null, null, tuple, {a: 42}), 1);
  await df.touch(df.add(0)).runAsync();
  t.equal(tuple.a, 42);
  t.equal(({}).polluted, undefined);
});

tape('modify refuses non-plain objects and accepts plain null-prototype tuples', async t => {
  // Stand-in for non-plain host objects (e.g. DOM nodes, window, location) without pulling in jsdom
  class HostElement {
    constructor() { this.innerHTML = ''; }
  }
  const el = new HostElement(),
        map = new Map(),
        nullProto = Object.assign(Object.create(null), {a: 10});

  const ctx = await context([el, map, ingest(nullProto)], {raw: true}),
        df = ctx.context.dataflow,
        op = df.add(0);

  // reject class instances, built-ins, dataflow, and operators on insert/remove/toggle
  t.throws(() => modify.call(ctx, 'd', el), /plain data/);
  t.throws(() => modify.call(ctx, 'd', [map]), /plain data/);
  t.throws(() => modify.call(ctx, 'd', null, df), /plain data/);
  t.throws(() => modify.call(ctx, 'd', null, null, op), /plain data/);

  // reject pre-existing non-plain rows (supplied without insert) as modify targets
  t.throws(() => modify.call(ctx, 'd', null, null, null, el, {innerHTML: '<b>x</b>'}), /plain data/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, map, {__vegaTestProp: 1}), /plain data/);

  // null-prototype and cross-realm plain objects/arrays still work
  const foreignObj = vm.runInNewContext('({a: 1})'),
        foreignArr = vm.runInNewContext('[1, 2]');
  t.equal(modify.call(ctx, 'd', foreignObj), 1);
  t.equal(modify.call(ctx, 'd', foreignArr), 1);
  t.equal(modify.call(ctx, 'd', null, null, null, nullProto, {a: 20}), 1);
  // rejected values do not partially apply earlier keys
  t.throws(() => modify.call(ctx, 'd', null, null, null, nullProto, {a: 99, constructor: 'x'}), /invalid property name/);
  await df.touch(df.add(0)).runAsync();
  t.equal(el.innerHTML, '');
  t.equal(map.__vegaTestProp, undefined);
  t.equal(nullProto.a, 20);
});

tape('modify guards scenegraph items and reserved item fields', async t => {
  const dataTuple = ingest({a: 1}),
        sgItem = ingest({x: 1}),
        ctx = await context([dataTuple, sgItem], {raw: true}),
        df = ctx.context.dataflow;
  Item.call(sgItem, {items: [sgItem]});

  // scenegraph items cannot be inserted/removed/toggled as data rows
  t.throws(() => modify.call(ctx, 'd', sgItem), /plain data/);
  t.throws(() => modify.call(ctx, 'd', null, sgItem), /plain data/);
  t.throws(() => modify.call(ctx, 'd', null, null, sgItem), /plain data/);

  // reject built-in namespace singletons (Math, JSON, Reflect)
  t.throws(() => modify.call(ctx, 'd', Math), /prototype objects/);
  t.throws(() => modify.call(ctx, 'd', null, null, null, JSON, {parse: 1}), /prototype objects/);

  // modifying reserved fields on a scenegraph item is rejected
  for (const key of ['bounds', 'mark', 'items', 'datum', 'context', 'pathCache', 'dirty', 'exit', 'clip_id', '_svg', '_bounds']) {
    t.throws(
      () => modify.call(ctx, 'd', null, null, null, sgItem, {[key]: 'bad'}),
      /invalid property name/,
      `modify scenegraph item ${key}`
    );
  }

  // control: ordinary properties on scenegraph items (e.g. force fx/fy) still work
  t.equal(modify.call(ctx, 'd', null, null, null, sgItem, {fx: 10, fy: 20}), 1);
  // control: ordinary data tuples can still set fields named bounds or _id
  t.equal(modify.call(ctx, 'd', null, null, null, dataTuple, {bounds: 5, _id: 'k'}), 1);

  await df.touch(df.add(0)).runAsync();
  t.equal(sgItem.fx, 10);
  t.equal(sgItem.fy, 20);
  t.equal(dataTuple.bounds, 5);
  t.equal(dataTuple._id, 'k');
});

tape('modify does not add items to a named mark', async t => {
  const ctx = await context(),
        data = ctx.context.data.d;

  data.mark = data.input;
  t.throws(() => modify.call(ctx, 'd', {a: 2}), /can not add items/);
  t.throws(() => modify.call(ctx, 'd', null, null, {a: 2}), /can not add items/);
  t.equal(modify.call(ctx, 'd', null, null, null, data.input.value[0], {a: 3}), 1);

  // the guard matches the input operator, not the data set name
  data.input = ctx.context.dataflow.add([]);
  t.equal(modify.call(ctx, 'd', {a: 2}), 1);
  t.end();
});

tape('modify rejects reserved properties of early DataJoin items', async t => {
  const ctx = await context(),
        // a hand-branded item, as DataJoin brands items before Mark runs
        item = ingest({});
  item[SCENEGRAPH_ITEM] = true;
  ctx.context.data.d.input.value = [item];
  for (const key of ['bounds', 'mark', 'items', 'datum', '_svg']) {
    t.throws(() => modify.call(ctx, 'd', null, null, null, item, {[key]: {}}), /invalid property name/, key);
  }
  t.equal(modify.call(ctx, 'd', null, null, null, item, {fill: 'red'}), 1);
  t.end();
});

tape('modify ignores inherited keys on values when Object.prototype is polluted', async t => {
  const ctx = await context(),
        df = ctx.context.dataflow,
        tuple = ctx.context.data.d.input.value[0];

  Object.defineProperty(Object.prototype, '__vegaModifyInherited', {
    value: 'inherited',
    enumerable: true,
    configurable: true,
    writable: true
  });

  try {
    t.equal(modify.call(ctx, 'd', null, null, null, tuple, {a: 99}), 1);
    await df.touch(df.add(0)).runAsync();
    t.equal(tuple.a, 99);
    t.equal(Object.prototype.hasOwnProperty.call(tuple, '__vegaModifyInherited'), false);
  } finally {
    delete Object.prototype.__vegaModifyInherited;
  }
});
