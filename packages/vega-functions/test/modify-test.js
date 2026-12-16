import tape from 'tape';
import { Dataflow, ingest } from 'vega-dataflow';
import { modify } from '../index.js';

async function context() {
  const dataflow = new Dataflow(),
        input = dataflow.add([ingest({a: 1})]);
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
  // a function that was inserted before carries a tuple id
  const tupleFn = ingest(() => { ++calls; });

  t.throws(() => modify.call(ctx, 'd', fn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', [{a: 2}, fn]), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, fn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, tupleFn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, [tupleFn]), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, null, fn), /not a function/);
  t.throws(() => modify.call(ctx, 'd', null, null, [fn]), /not a function/);

  // functions nested inside data values are inert and remain accepted
  t.equal(modify.call(ctx, 'd', [[fn]]), 1);
  t.equal(modify.call(ctx, 'd', {a: 7, fn}), 1);

  await df.touch(df.add(0)).runAsync();
  t.equal(calls, 0);
});
