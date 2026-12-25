import tape from 'tape';
import * as vega from 'vega';
import { expressionInterpreter } from '../index.js';

async function runBothModes(spec, {roundtrip = true} = {}) {
  const views = {};
  for (const mode of ['codegen', 'interp']) {
    let rt = vega.parse(spec, null, mode === 'interp' ? {ast: true} : undefined);
    if (roundtrip) rt = JSON.parse(JSON.stringify(rt));
    const view = new vega.View(rt, {
      renderer: 'none',
      ...(mode === 'interp' ? {expr: expressionInterpreter} : null)
    });
    await view.runAsync();
    views[mode] = view;
  }
  return views;
}

function finalizeAll(views) {
  Object.values(views).forEach(v => v.finalize());
}

tape('View treats $-keyed literals in transforms, updates, and parameters as data', async t => {
  let called = 0;
  globalThis.__vegaLiteralDataSpy = () => { ++called; return 1; };

  try {
    const exprObj = {
      $expr: {
        code: 'globalThis.__vegaLiteralDataSpy()',
        ast: {type: 'Literal', value: 999}
      },
      $params: {p: {$expr: {code: 'globalThis.__vegaLiteralDataSpy()', ast: {type: 'Literal', value: 1}}}}
    };

    const views = await runBothModes({
      signals: [
        {name: 'trig', value: 0},
        {name: 's', value: null, on: [{events: {signal: 'trig'}, update: {value: exprObj}}]}
      ],
      projections: [{name: 'p', type: 'mercator', fit: exprObj}],
      data: [
        {
          name: 'd',
          values: [{x: 0, y: 0, k: 'a'}],
          transform: [{
            type: 'force',
            static: true,
            iterations: 1,
            forces: [{force: 'collide', radius: exprObj}]
          }]
        },
        {name: 'ld', values: [exprObj], format: {type: {signal: "'json'"}}}
      ],
      scales: [
        {name: 'x', type: 'linear', domain: [0, 1], range: [0, 100]},
        {name: 's', type: 'band', domain: {data: 'd', field: 'k', sort: {field: 'x', op: exprObj}}, range: [0, 100]}
      ],
      axes: [{orient: 'bottom', scale: 'x', format: exprObj}],
      marks: [
        {type: 'text', overlap: {method: exprObj, separation: exprObj}},
        {
          type: 'group',
          from: {facet: {name: 'f1', data: 'd', groupby: 'k'}},
          signals: [{name: 'nested', value: null, on: [{events: {signal: 'trig'}, update: {value: exprObj}}]}]
        }
      ]
    });

    for (const mode of ['codegen', 'interp']) {
      await views[mode].signal('trig', 1).runAsync();
      await views[mode].signal('trig', 2).runAsync();
      t.deepEqual(views[mode].signal('s'), exprObj, `${mode}: preserves signal update literal`);
    }
    finalizeAll(views);

    const dataLiteral = {$context: true, $schema: 'v6', $total: 10, $value: 42};
    const viewsData = await runBothModes({
      data: [{
        name: 'd',
        values: [{k: 1, v: 10}],
        transform: [{type: 'impute', field: 'v', key: 'k', keyvals: [1, 2], value: dataLiteral}]
      }]
    });
    for (const mode of ['codegen', 'interp']) {
      const row = viewsData[mode].data('d').find(r => r.k === 2);
      t.deepEqual(row.v, dataLiteral, `${mode}: preserves $-keyed data literal`);
    }
    finalizeAll(viewsData);

    t.equal(called, 0);
  } finally {
    delete globalThis.__vegaLiteralDataSpy;
  }

  t.end();
});

tape('View isolates literal objects across subflow instances', async t => {
  for (const mode of ['codegen', 'interp']) {
    const rt = vega.parse({
      data: [
        {name: 'grp', values: [{k: 'a'}]},
        {name: 'sink', values: [], transform: [{type: 'formula', as: 'tag', expr: "'changed'"}]}
      ],
      signals: [{name: 'fire', value: 0}],
      marks: [{
        type: 'group',
        from: {data: 'grp'},
        signals: [
          {name: 'lit', value: null, on: [{events: {signal: 'fire'}, update: {value: {x: 1}}}]},
          {name: 'push', update: "lit && !length(data('sink')) ? modify('sink', lit) : 0"}
        ]
      }]
    }, null, mode === 'interp' ? {ast: true} : undefined);

    const view = new vega.View(rt, {
      renderer: 'none',
      ...(mode === 'interp' ? {expr: expressionInterpreter} : null)
    });
    await view.runAsync();
    await view.signal('fire', 1).runAsync();
    await view.signal('fire', 2).runAsync();
    await view.change('grp', vega.changeset().insert({k: 'b'})).runAsync();
    await view.signal('fire', 3).runAsync();
    await view.signal('fire', 4).runAsync();

    const subOp = rt.operators.find(o => o.params && o.params.subflow);
    t.deepEqual(subOp.params.subflow.$subflow.updates[0].update, {x: 1}, `${mode}: subflow spec literal stays unmutated`);
    t.deepEqual(view._runtime.subcontext[1].signals.lit.value, {x: 1}, `${mode}: second group receives clean literal`);
    view.finalize();
  }

  t.end();
});

tape('View isolates literal objects across reused runtime specs', async t => {
  const rt = vega.parse({
    data: [{name: 'sink', values: [], transform: [{type: 'formula', as: 'tag', expr: "'changed'"}]}],
    signals: [
      {name: 'trig', value: 0},
      {name: 'lit', value: null, on: [{events: {signal: 'trig'}, update: {value: {x: 1}}}]},
      {name: 'push', update: "lit && trig === 1 ? modify('sink', lit) : 0"}
    ]
  });

  const v1 = new vega.View(rt, {renderer: 'none'});
  await v1.runAsync();
  await v1.signal('trig', 1).runAsync();
  v1.finalize();

  const v2 = new vega.View(rt, {renderer: 'none'});
  await v2.runAsync();
  await v2.signal('trig', 2).runAsync();

  t.deepEqual(rt.updates[0].update, {x: 1}, 'runtime spec literal stays unmutated');
  t.deepEqual(v2.signal('lit'), {x: 1}, 'second View receives clean literal');
  v2.finalize();

  t.end();
});
