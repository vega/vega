import assert from 'node:assert/strict';

const seed = 123_456_789;
const arraySize = 100_000;
const runtimeUpdates = 3_000;
const domainSize = 10_000;
// Use an odd count to leave the scale reversed after the updates.
const scaleUpdates = 5;
const binCount = 50_000;
const binsRangeUpdates = 30;

// These cases time sibling parameter updates with an unchanged large array.
// The JSON input-copy workloads live separately in loader.js.
export async function measureTransformMarshall(vega, logger) {
  const timings = {
    // Dataflow parameter marshalling through a minimal transform.
    runtime_marshall_large_array: measureRuntimeMarshall(vega, logger),

    // View signal updates and scale reconfiguration. The array supplies the
    // band domain in the first case and the linear bin boundaries in the second.
    scale_signal_domain_update: await measureScaleDomainUpdate(vega, logger),
    scale_linear_bins_range_update: await measureLinearBinsRangeUpdate(vega, logger)
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function measureRuntimeMarshall(vega, logger) {
  class Noop extends vega.Transform {
    static Definition = {
      type: 'Noop',
      params: [
        {name: 'values', type: 'number', array: true},
        {name: 'flag', type: 'number'}
      ]
    };

    transform({values, flag}) {
      this.arrayLength = values.length;
      this.value = flag;
    }
  }

  const random = vega.randomLCG(seed);
  const values = Array.from({length: arraySize}, () => random());
  const df = new vega.Dataflow().logger(logger);
  const ctx = vega.runtimeContext(df, {noop: Noop});
  const spec = {
    id: 'noop', type: 'noop', params: {values: {$ref: 'values'}, flag: {$ref: 'flag'}}
  };
  ctx.parseOperator({id: 'values', value: values});
  ctx.parseOperator({id: 'flag', value: 0});
  ctx.parseOperator(spec);
  ctx.parseOperatorParameters(spec);
  df.run();

  const flag = ctx.get('flag');
  const start = performance.now();
  for (let i = 1; i <= runtimeUpdates; ++i) {
    df.update(flag, i).run();
  }
  const elapsed = performance.now() - start;

  const noop = ctx.get('noop');
  assert.equal(noop.value, runtimeUpdates);
  assert.equal(noop.arrayLength, arraySize);
  return elapsed;
}

async function measureScaleDomainUpdate(vega, logger) {
  const random = vega.randomLCG(seed);
  const domain = Array.from({length: domainSize}, (_, i) => `${i}-${random()}`);
  const spec = {
    signals: [
      {name: 'categories', value: domain},
      {name: 'reverse', value: false}
    ],
    scales: [{
      name: 'x', type: 'band', domain: {signal: 'categories'},
      range: [0, domainSize], reverse: {signal: 'reverse'}
    }]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    await view.runAsync();
    assert.equal(view.scale('x')(domain[0]), 0);

    const start = performance.now();
    for (let i = 1; i <= scaleUpdates; ++i) {
      await view.signal('reverse', i % 2 === 1).runAsync();
    }
    const elapsed = performance.now() - start;

    const scale = view.scale('x');
    assert.equal(scale.domain().length, domainSize);
    assert.equal(scale(domain[0]), domainSize - 1);
    assert.equal(scale(domain[domainSize - 1]), 0);
    return elapsed;
  } finally {
    view.finalize();
  }
}

async function measureLinearBinsRangeUpdate(vega, logger) {
  const bins = Array.from({length: binCount}, (_, i) => i);
  const spec = {
    signals: [
      {name: 'boundaries', value: bins},
      {name: 'w', value: binCount}
    ],
    scales: [{
      name: 'x', type: 'linear', domain: [0, binCount],
      bins: {signal: 'boundaries'}, range: [0, {signal: 'w'}]
    }]
  };
  const midpoint = binCount / 2;
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    await view.runAsync();
    assert.equal(view.scale('x')(midpoint), midpoint);

    const start = performance.now();
    for (let i = 1; i <= binsRangeUpdates; ++i) {
      await view.signal('w', binCount + i).runAsync();
    }
    const elapsed = performance.now() - start;

    const scale = view.scale('x');
    const rangeEnd = binCount + binsRangeUpdates;
    assert.deepEqual(scale.bins, bins);
    assert.deepEqual(scale.range(), [0, rangeEnd]);
    assert.equal(scale(midpoint), rangeEnd / 2);
    return elapsed;
  } finally {
    view.finalize();
  }
}
