import tape from 'tape';
import { Dataflow, ingest } from 'vega-dataflow';
import { encode } from '../index.js';

async function context() {
  const dataflow = new Dataflow(),
        source = dataflow.add([]);
  await dataflow.runAsync();
  return {context: {dataflow}, source};
}

tape('encode pulses the mark operator of a scenegraph item', async t => {
  const ctx = await context(),
        item = ingest({mark: {source: ctx.source}});
  t.equal(encode.call(ctx, item, 'hover'), item);
  t.equal(encode.call(ctx, item, 'hover', 1), 1);
  t.equal(encode.call(ctx, null, 'hover', 2), 2);
});

tape('encode refuses items whose mark source is not an operator', async t => {
  const ctx = await context(),
        df = ctx.context.dataflow;
  let calls = 0;
  const fake = {id: 'fake', rank: 0, stamp: -1, run() { ++calls; return {}; }};

  t.throws(() => encode.call(ctx, {mark: {source: fake}}, 'enter'), /scenegraph item/);
  t.throws(() => encode.call(ctx, {mark: {}}, 'enter'), /scenegraph item/);
  t.throws(() => encode.call(ctx, () => {}, 'enter'), /scenegraph item/);

  await df.runAsync();
  t.equal(calls, 0);
});
