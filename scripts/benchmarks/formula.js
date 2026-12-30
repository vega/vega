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

export async function measureFormulaParseAndInsert(vega, logger) {
  const inline = createFormulaSpec(createFormulaRows());
  const external = createFormulaSpec();
  const ast = {ast: true};

  let start = performance.now();
  vega.parse(inline);
  const inlineDefault = performance.now() - start;

  start = performance.now();
  const compiled = vega.parse(external);
  const externalDefault = performance.now() - start;

  start = performance.now();
  vega.parse(inline, null, ast);
  const inlineAst = performance.now() - start;

  start = performance.now();
  const interpreted = vega.parse(external, null, ast);
  const externalAst = performance.now() - start;

  const options = {renderer: 'none', logger};
  const insertCompiled = await measureInsert(new vega.View(compiled, options));
  const insertInterpreted = await measureInsert(new vega.View(interpreted, {
    ...options, expr: expressionInterpreter
  }));

  const timings = {
    formula_parse_inline_default: inlineDefault,
    formula_parse_external_default: externalDefault,
    formula_parse_inline_ast: inlineAst,
    formula_parse_external_ast: externalAst,
    formula_insert_compiled: insertCompiled,
    formula_insert_interpreted: insertInterpreted
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function createFormulaRows() {
  return Array.from({length: rowCount}, (_, x) => ({x}));
}

function createFormulaSpec(values) {
  return {
    signals: [{name: 'offset', value: initialOffset}],
    data: [{
      name: 'rows',
      ...(values === undefined ? {} : {values}),
      transform: [{type: 'formula', expr: 'datum.x * 2 + offset', as: 'result'}]
    }]
  };
}

async function measureFormula(engine, createView) {
  const spec = createFormulaSpec(createFormulaRows());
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

async function measureInsert(view) {
  try {
    await view.runAsync();
    assert.equal(view.data('rows').length, 0);
    const rows = createFormulaRows();

    const start = performance.now();
    await view.insert('rows', rows).runAsync();
    const elapsed = performance.now() - start;

    assertFormulaOutput(view, initialOffset);
    return elapsed;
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
