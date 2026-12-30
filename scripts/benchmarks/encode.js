import assert from 'node:assert/strict';

const markCount = 50_000;
const domainEnd = markCount - 1;
const chartWidth = 500;
const initialOffset = 0;
const updatedOffset = 20;
const positionTolerancePixels = 1e-6;

function assertPositions(view, offset) {
  const symbols = view.data('symbols');
  assert.equal(symbols.length, markCount);
  for (const index of [0, Math.floor(markCount / 2), domainEnd]) {
    const expectedX = index / domainEnd * chartWidth + offset;
    assert.ok(Math.abs(symbols[index].x - expectedX) < positionTolerancePixels);
  }
}

export async function measureScaleLookupUpdate(vega, logger) {
  const spec = {
    width: chartWidth,
    autosize: 'none',
    signals: [{name: 'offset', value: initialOffset}],
    data: [{name: 'points', values: Array.from({length: markCount}, (_, x) => ({x}))}],
    scales: [{name: 'x', type: 'linear', domain: [0, domainEnd], range: 'width'}],
    marks: [{
      name: 'symbols', type: 'symbol', from: {data: 'points'},
      encode: {update: {x: {signal: "scale('x', datum.x) + offset"}}}
    }]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    await view.runAsync();
    assertPositions(view, initialOffset);

    const start = performance.now();
    await view.signal('offset', updatedOffset).runAsync();
    const elapsed = performance.now() - start;

    assertPositions(view, updatedOffset);
    assert.ok(Number.isFinite(elapsed) && elapsed > 0);
    return {encode_scale_lookup_update: elapsed};
  } finally {
    view.finalize();
  }
}
