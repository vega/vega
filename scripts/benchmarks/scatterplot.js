import assert from 'node:assert/strict';

export const scatterplotFixture = {seed: 123_456_789, size: 10_000};
const {seed, size} = scatterplotFixture;
const chartSizePixels = 500;
const xDomainSpan = 1;
const initialXOffset = 0;
const pannedXOffset = 0.1;
const positionTolerancePixels = 1e-6;

function createScatterplot(vega) {
  // Vega ingests the input objects, so start each view with fresh data.
  const random = vega.randomLCG(seed);
  const values = Array.from({length: size}, () => ({x: random(), y: random()}));
  const spec = {
    width: chartSizePixels,
    height: chartSizePixels,
    autosize: 'none',
    signals: [{name: 'offset', value: initialXOffset}],
    data: [{name: 'points', values}],
    scales: [{
      name: 'x', type: 'linear', zero: false, range: 'width',
      domain: {signal: `[offset, offset + ${xDomainSpan}]`}
    }],
    marks: [{
      name: 'symbols', type: 'symbol', from: {data: 'points'},
      encode: {
        enter: {y: {signal: `datum.y * ${chartSizePixels}`}},
        update: {x: {scale: 'x', field: 'x'}}
      }
    }]
  };
  const pixelsPerDomainUnit = chartSizePixels / xDomainSpan;
  const firstX = (values[0].x - initialXOffset) * pixelsPerDomainUnit;
  const panDistancePixels = (pannedXOffset - initialXOffset) * pixelsPerDomainUnit;
  return {spec, firstX, panDistancePixels};
}

function assertSymbols(view, expectedX) {
  const symbols = view.data('symbols');
  assert.equal(symbols.length, size);
  assert.ok(Math.abs(symbols[0].x - expectedX) < positionTolerancePixels);
}

export async function measureScatterplot(vega, logger) {
  const {spec, firstX, panDistancePixels} = createScatterplot(vega);

  const initStart = performance.now();
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    await view.runAsync();
    const init = performance.now() - initStart;
    assertSymbols(view, firstX);

    const panStart = performance.now();
    await view.signal('offset', pannedXOffset).runAsync();
    const pan = performance.now() - panStart;
    assertSymbols(view, firstX - panDistancePixels);

    assert.ok([init, pan].every(ms => Number.isFinite(ms) && ms > 0));
    return {scatter_init: init, scatter_pan: pan};
  } finally {
    view.finalize();
  }
}
