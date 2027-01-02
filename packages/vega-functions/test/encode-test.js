import tape from 'tape';
import { Dataflow, Operator, ingest } from 'vega-dataflow';
import { setMarkSource } from 'vega-scenegraph';
import { encode } from '../index.js';

async function context() {
  const dataflow = new Dataflow(),
        source = dataflow.add([]);
  await dataflow.runAsync();
  return {context: {dataflow}, source};
}

function markWithSource(source) {
  const mark = {};
  setMarkSource(mark, source);
  return mark;
}

tape('encode pulses the mark operator of a scenegraph item', async t => {
  const ctx = await context(),
        item = ingest({mark: markWithSource(ctx.source)});
  t.equal(encode.call(ctx, item, 'hover'), item);
  t.equal(encode.call(ctx, item, 'hover', 1), 1);
  t.equal(encode.call(ctx, null, 'hover', 2), 2);
});

tape('encode refuses items whose mark source is not an operator', async t => {
  const ctx = await context(),
        df = ctx.context.dataflow;
  let calls = 0;
  const fake = {id: 'fake', rank: 0, stamp: -1, run() { ++calls; return {}; }};

  t.throws(() => encode.call(ctx, {mark: markWithSource(fake)}, 'enter'), /scenegraph item/);
  t.throws(() => encode.call(ctx, {mark: {}}, 'enter'), /scenegraph item/);
  t.throws(() => encode.call(ctx, {mark: {source: ctx.source}}, 'enter'), /scenegraph item/);
  t.throws(() => encode.call(ctx, () => {}, 'enter'), /scenegraph item/);

  await df.runAsync();
  t.equal(calls, 0);
});

tape('encode refuses items whose mark source only inherits from Operator', async t => {
  const ctx = await context();
  let calls = 0;
  const fake = Object.assign(Object.create(Operator.prototype), {
    id: 'fake',
    rank: 0,
    stamp: -1,
    _update() { ++calls; },
    marshall: [].join,
    length: 1,
    0: 'bad'
  });

  t.ok(fake instanceof Operator);
  t.throws(() => encode.call(ctx, {mark: markWithSource(fake)}, 'enter'), /scenegraph item/);

  await ctx.context.dataflow.runAsync();
  t.equal(calls, 0);
});
