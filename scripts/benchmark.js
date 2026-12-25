import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const warmups = 5;
const iterations = 15;
// Three is the smallest sample whose median resists one unusually slow process.
const processCount = 3;
const DATADOG_GAUGE = 3; // MetricIntakeType.GAUGE in the v2 series API

const seed = 123456789;
const size = 10_000;
const width = 500;
const panOffset = 0.1;

async function main(mode) {
  if (mode === '--metrics') {
    const report = JSON.parse(readFileSync(0, 'utf8'));
    process.stdout.write(JSON.stringify(datadogMetrics(report)));
  } else if (mode === '--sample') {
    process.stdout.write(JSON.stringify(await collectSamples()));
  } else {
    process.stdout.write(JSON.stringify(runBenchmarkSuite(), null, 2) + '\n');
  }
}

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

async function measureScatterplot(vega, logger) {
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

async function collectSamples() {
  const vega = await import('vega');
  const logger = vega.logger(vega.Error, undefined, (_, level, args) => {
    throw new Error(args.join(' '));
  });

  for (let i = 0; i < warmups; ++i) {
    await measureScatterplot(vega, logger);
  }

  const samples = {};
  for (let i = 0; i < iterations; ++i) {
    const timings = await measureScatterplot(vega, logger);
    for (const [name, ms] of Object.entries(timings)) {
      (samples[name] ??= []).push(ms);
    }
  }
  return samples;
}

function median(values) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
}

function runBenchmarkSuite() {
  // Repeat serially in fresh processes to capture variation between V8 instances.
  const samples = Array.from({length: processCount}, () => JSON.parse(
    execFileSync(process.execPath, [process.argv[1], '--sample'], {encoding: 'utf8'})
  ));
  const results = Object.keys(samples[0]).map(name => {
    const medians = samples.map(run => median(run[name]));
    return {name, medians, duration: median(medians)};
  });
  return {
    suite: 'v1', timestamp: Math.floor(Date.now() / 1000), unit: 'millisecond',
    sha: process.env.GITHUB_SHA, image: process.env.ImageVersion,
    node: process.version, v8: process.versions.v8, cpu: cpus()[0].model,
    seed, size, warmups, iterations, results, samples
  };
}

function datadogMetrics(report) {
  const major = report.node.slice(1).split('.')[0];
  return {
    series: report.results.map(({name, duration}) => ({
      metric: 'vega.benchmark.duration',
      type: DATADOG_GAUGE,
      unit: report.unit,
      points: [{timestamp: report.timestamp, value: duration}],
      tags: [
        'service:vega', 'env:ci', `suite:${report.suite}`, `runtime:node${major}`,
        'runner:linux_x64', 'cadence:scheduled', `case:${name}`
      ]
    }))
  };
}

await main(process.argv[2]);
