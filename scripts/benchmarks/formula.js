import assert from 'node:assert/strict';
import {expressionInterpreter} from 'vega-interpreter';

const rowCount = 10_000;
const initialOffset = 0;
const updatedOffset = 1;

export function measureCompiledFormula(vega, logger) {
  return measureFormula('compiled', spec =>
    new vega.View(vega.parse(spec), {renderer: 'none', logger})
  );
}

export function measureInterpretedFormula(vega, logger) {
  return measureFormula('interpreted', spec => {
    const runtime = vega.parse(spec, null, {ast: true});
    return new vega.View(runtime, {renderer: 'none', logger, expr: expressionInterpreter});
  });
}

function createFormulaSpec() {
  return {
    signals: [{name: 'offset', value: initialOffset}],
    data: [{
      name: 'rows',
      values: Array.from({length: rowCount}, (_, x) => ({x})),
      transform: [{type: 'formula', expr: 'datum.x * 2 + offset', as: 'result'}]
    }]
  };
}

async function measureFormula(engine, createView) {
  const spec = createFormulaSpec();
  const beforeParse = performance.now();
  const view = createView(spec);
  try {
    await view.runAsync();
    const startupMs = performance.now() - beforeParse;
    assertFormulaOutput(view, initialOffset);

    const beforeSignalUpdate = performance.now();
    await view.signal('offset', updatedOffset).runAsync();
    const signalUpdateMs = performance.now() - beforeSignalUpdate;
    assertFormulaOutput(view, updatedOffset);

    assert.ok([startupMs, signalUpdateMs].every(ms => Number.isFinite(ms) && ms > 0));
    return {
      [`formula_init_${engine}`]: startupMs,
      [`formula_update_${engine}`]: signalUpdateMs
    };
  } finally {
    view.finalize();
  }
}

function assertFormulaOutput(view, offset) {
  const rows = view.data('rows');
  assert.equal(rows.length, rowCount);
  assert.equal(rows[0].result, offset);
  assert.equal(rows[rowCount - 1].result, (rowCount - 1) * 2 + offset);
}
