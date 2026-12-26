import assert from 'node:assert/strict';

const size = 10_000;

export async function measureFormula(vega, logger, expr) {
  const spec = {
    signals: [{name: 'offset', value: 0}],
    data: [{
      name: 'rows',
      values: Array.from({length: size}, (_, x) => ({x})),
      transform: [{type: 'formula', expr: 'datum.x * 2 + offset', as: 'result'}]
    }]
  };
  const mode = expr ? 'interpreted' : 'compiled';
  const parseOptions = expr ? {ast: true} : undefined;
  const viewOptions = {renderer: 'none', logger, expr};

  const initStart = performance.now();
  const view = new vega.View(vega.parse(spec, null, parseOptions), viewOptions);
  try {
    await view.runAsync();
    const init = performance.now() - initStart;
    assertResults(view, 0);

    const updateStart = performance.now();
    await view.signal('offset', 1).runAsync();
    const update = performance.now() - updateStart;
    assertResults(view, 1);

    assert.ok([init, update].every(ms => Number.isFinite(ms) && ms > 0));
    return {[`formula_init_${mode}`]: init, [`formula_update_${mode}`]: update};
  } finally {
    view.finalize();
  }
}

function assertResults(view, offset) {
  const rows = view.data('rows');
  assert.equal(rows.length, size);
  assert.equal(rows[0].result, offset);
  assert.equal(rows[size - 1].result, (size - 1) * 2 + offset);
}
