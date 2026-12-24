import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dataflow, ingest } from 'vega-dataflow';
import { encode } from '../index.js';

async function context() {
  const dataflow = new Dataflow(),
        source = dataflow.add([]);
  await dataflow.runAsync();
  return {context: {dataflow}, source};
}

test('encode pulses the mark operator of a scenegraph item', async () => {
  const ctx = await context(),
        item = ingest({mark: {source: ctx.source}});
  assert.strictEqual(encode.call(ctx, item, 'hover'), item);
  assert.strictEqual(encode.call(ctx, item, 'hover', 1), 1);
  assert.strictEqual(encode.call(ctx, null, 'hover', 2), 2);
});

test('encode refuses items whose mark source is not an operator', async () => {
  const ctx = await context(),
        df = ctx.context.dataflow;
  let calls = 0;
  const fake = {id: 'fake', rank: 0, stamp: -1, run() { ++calls; return {}; }};

  assert.throws(() => encode.call(ctx, {mark: {source: fake}}, 'enter'), /scenegraph item/);
  assert.throws(() => encode.call(ctx, {mark: {}}, 'enter'), /scenegraph item/);
  assert.throws(() => encode.call(ctx, () => {}, 'enter'), /scenegraph item/);

  await df.runAsync();
  assert.strictEqual(calls, 0);
});
