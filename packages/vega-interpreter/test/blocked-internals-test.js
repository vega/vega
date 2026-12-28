import tape from 'tape';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';

async function probeRuntimeInternals(t, ast) {
  const spec = {
    width: 50, height: 50,
    data: [{name: 'd', values: [{x: 1}]}],
    marks: [{
      type: 'rect', name: 'm', from: {data: 'd'},
      encode: {enter: {width: {value: 10}, height: {value: 10}, fill: {value: 'steelblue'}}}
    }],
    signals: [
      {name: 'mt', value: null, on: [{events: {type: 'timer', throttle: 50},
        update: "mt || data('m')[0].mark.marktype"}]},
      {name: 'ctx', value: null, on: [{events: {type: 'timer', throttle: 50},
        update: "ctx || data('m')[0].mark.group.context"}]},
      {name: 'df', value: null, on: [{events: {type: 'timer', throttle: 50},
        update: "df || data('m')[0].mark.source.pulse.dataflow"}]}
    ]
  };

  const view = new vega.View(vega.parse(spec, null, ast ? {ast: true} : undefined), {
    renderer: 'none',
    expr: ast ? expressionInterpreter : undefined
  });
  const svgP = view.toSVG().catch(() => {});
  try {
    // wait until the control signal settles (mark data must stay readable)
    for (let i = 0; i < 40 && view.signal('mt') === null; ++i) {
      await new Promise(r => setTimeout(r, 50));
    }
    await svgP;

    t.equal(view.signal('mt'), 'rect', 'mark data stays readable');
    t.ok(view.signal('ctx') == null, 'context read returns nothing');
    t.ok(view.signal('df') == null, 'dataflow read returns nothing');
  } finally {
    view.finalize();
  }
}

tape('codegen expressions cannot read runtime internals through scenegraph items', async t => {
  await probeRuntimeInternals(t, false);
  t.end();
});

tape('interpreter expressions cannot read runtime internals through scenegraph items', async t => {
  await probeRuntimeInternals(t, true);
  t.end();
});
