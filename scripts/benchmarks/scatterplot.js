import assert from 'node:assert/strict';

export const scatterplotFixture = {seed: 123456789, size: 10_000};
const {seed, size} = scatterplotFixture;
const width = 500;
const panOffset = 0.1;

function createScatterplot(vega) {
  // Vega ingests the input objects, so start each view with fresh data.
  const random = vega.randomLCG(seed);
  const values = Array.from({length: size}, () => ({x: random(), y: random()}));
  const spec = {
    width,
    height: 500,
    autosize: 'none',
    signals: [{name: 'offset', value: 0}],
    data: [{name: 'points', values}],
    scales: [{
      name: 'x', type: 'linear', zero: false, range: 'width',
      domain: {signal: '[offset, offset + 1]'}
    }],
    marks: [{
      name: 'symbols', type: 'symbol', from: {data: 'points'},
      encode: {
        enter: {y: {signal: 'datum.y * 500'}},
        update: {x: {scale: 'x', field: 'x'}}
      }
    }]
  };
  return {spec, firstX: values[0].x * width};
}

function assertSymbols(view, expectedX) {
  const symbols = view.data('symbols');
  assert.equal(symbols.length, size);
  assert.ok(Math.abs(symbols[0].x - expectedX) < 1e-6);
}

export async function measureScatterplot(vega, logger) {
  const {spec, firstX} = createScatterplot(vega);

  const initStart = performance.now();
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    await view.runAsync();
    const init = performance.now() - initStart;
    assertSymbols(view, firstX);

    const panStart = performance.now();
    await view.signal('offset', panOffset).runAsync();
    const pan = performance.now() - panStart;
    assertSymbols(view, firstX - panOffset * width);

    assert.ok([init, pan].every(ms => Number.isFinite(ms) && ms > 0));
    return {scatter_init: init, scatter_pan: pan};
  } finally {
    view.finalize();
  }
}
