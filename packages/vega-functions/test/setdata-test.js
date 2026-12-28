import tape from 'tape';
import {Dataflow, SCENEGRAPH_ITEM, ingest} from 'vega-dataflow';
import {expressionFunction} from '../index.js';

const setdata = expressionFunction('setdata');

function context() {
  const dataflow = new Dataflow(),
        input = dataflow.add([]);
  // the changeset pulse computation runs ingest on the inserted values
  dataflow.pulse = (op, changes) => {
    changes.pulse({add: [], rem: [], mod: [], clean() {}}, []);
  };
  return {context: {dataflow, data: {d: {input}}}};
}

tape('setdata refuses operators and scenegraph items', t => {
  const ctx = context(),
        item = ingest({});
  item[SCENEGRAPH_ITEM] = true;
  for (const bad of [ctx.context.dataflow.add(5), item]) {
    t.throws(() => setdata.call(ctx, 'd', [bad]), /plain objects or arrays/);
  }
  t.end();
});

tape('setdata refuses to replace the items of a mark', t => {
  const ctx = context();
  ctx.context.data.d.mark = ctx.context.data.d.input;
  t.throws(() => setdata.call(ctx, 'd', [{x: 1}]), /items of a mark/);
  t.equal(setdata.call(context(), 'd', [{x: 1}]), 1);
  t.end();
});
