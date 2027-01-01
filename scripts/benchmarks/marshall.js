import assert from 'node:assert/strict';

const seed = 123_456_789;
const arraySize = 100_000;
const runtimeUpdates = 3_000;
const updatedArraySize = 10_000;
// Use an odd count so the final sentinel differs from the initial one.
const arrayUpdates = 201;
const domainSize = 10_000;
// Use an odd count to leave the scale reversed after the updates.
const scaleUpdates = 5;
const binCount = 50_000;
const binsRangeUpdates = 30;

// These cases time parameter updates with changed and unchanged arrays.
// The JSON input-copy workloads live separately in loader.js.
export async function measureTransformMarshall(vega, logger) {
  const timings = {
    // Dataflow parameter marshalling through a minimal transform.
    runtime_marshall_large_array: measureRuntimeMarshall(vega, logger),
    runtime_marshall_array_updates: measureRuntimeArrayUpdates(vega, logger),

    // View signal updates and scale reconfiguration. The array supplies the
    // band domain in the first case and the linear bin boundaries in the second.
    scale_signal_domain_update: await measureScaleDomainUpdate(vega, logger),
    scale_linear_bins_range_update: await measureLinearBinsRangeUpdate(vega, logger)
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function initRuntimeMarshall(vega, logger, values, observeArraySentinel = false) {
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

  const RuntimeTransform = observeArraySentinel ? class extends Noop {
    transform(params) {
      super.transform(params);
      this.arraySentinel = params.values[0];
    }
  } : Noop;
  const df = new vega.Dataflow().logger(logger);
  const ctx = vega.runtimeContext(df, {noop: RuntimeTransform});
  const spec = {
    id: 'noop', type: 'noop', params: {values: {$ref: 'values'}, flag: {$ref: 'flag'}}
  };
  ctx.parseOperator({id: 'values', value: values});
  ctx.parseOperator({id: 'flag', value: 0});
  ctx.parseOperator(spec);
  ctx.parseOperatorParameters(spec);
  df.run();
  return {df, ctx};
}

function measureRuntimeMarshall(vega, logger) {
  const random = vega.randomLCG(seed);
  const values = Array.from({length: arraySize}, () => random());
  const {df, ctx} = initRuntimeMarshall(vega, logger, values);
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

function measureRuntimeArrayUpdates(vega, logger) {
  const arrays = [Array(updatedArraySize).fill(0), Array(updatedArraySize).fill(1)];
  const {df, ctx} = initRuntimeMarshall(vega, logger, arrays[0], true);
  const values = ctx.get('values');
  const start = performance.now();
  for (let i = 1; i <= arrayUpdates; ++i) {
    df.update(values, arrays[i % 2]).run();
  }
  const elapsed = performance.now() - start;

  const noop = ctx.get('noop');
  assert.equal(noop.arrayLength, updatedArraySize);
  assert.equal(noop.arraySentinel, arrays[arrayUpdates % 2][0]);
  assert.equal(noop.value, 0);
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
