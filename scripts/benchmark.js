import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const seed = 123456789;
const size = 10000;
const warmups = 5;
const iterations = 15;

async function measure() {
  const vega = await import('vega');
  const logger = vega.logger(vega.Error, undefined, (_, level, args) => {
    throw new Error(args.join(' '));
  });
  const samples = {scatter_init: [], scatter_pan: []};

  for (let i = -warmups; i < iterations; ++i) {
    // Vega ingests the input objects, so start each view with fresh data.
    const random = vega.randomLCG(seed);
    const values = Array.from({length: size}, () => ({x: random(), y: random()}));
    const spec = {
      width: 500, height: 500, autosize: 'none',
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

    const start = performance.now();
    const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
    await view.runAsync();
    const init = performance.now() - start;

    assert.equal(view.data('symbols').length, size);
    const x = values[0].x * 500;
    assert.ok(Math.abs(view.data('symbols')[0].x - x) < 1e-6);

    const panStart = performance.now();
    await view.signal('offset', 0.1).runAsync();
    const pan = performance.now() - panStart;

    assert.equal(view.data('symbols').length, size);
    assert.ok(Math.abs(view.data('symbols')[0].x - (x - 50)) < 1e-6);
    view.finalize();
    assert.ok([init, pan].every(ms => Number.isFinite(ms) && ms > 0));
    if (i >= 0) {
      samples.scatter_init.push(init);
      samples.scatter_pan.push(pan);
    }
  }
  return samples;
}

function median(values) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
}

function datadogMetrics(report) {
  const major = report.node.slice(1).split('.')[0];
  return {
    series: report.results.map(({name, duration}) => ({
      metric: 'vega.benchmark.duration',
      type: 3, // gauge
      unit: report.unit,
      points: [{timestamp: report.timestamp, value: duration}],
      tags: [
        'service:vega', 'env:ci', `suite:${report.suite}`, `runtime:node${major}`,
        'runner:linux_x64', 'cadence:scheduled', `case:${name}`
      ]
    }))
  };
}

if (process.argv[2] === '--metrics') {
  const report = JSON.parse(readFileSync(0, 'utf8'));
  process.stdout.write(JSON.stringify(datadogMetrics(report)));
} else if (process.argv[2] === '--sample') {
  process.stdout.write(JSON.stringify(await measure()));
} else {
  // Repeat serially in fresh processes to capture variation between V8 instances.
  const samples = Array.from({length: 3}, () => JSON.parse(
    execFileSync(process.execPath, [process.argv[1], '--sample'], {encoding: 'utf8'})
  ));
  const results = Object.keys(samples[0]).map(name => {
    const medians = samples.map(run => median(run[name]));
    return {name, medians, duration: median(medians)};
  });
  const report = {
    suite: 'v1', timestamp: Math.floor(Date.now() / 1000), unit: 'millisecond',
    sha: process.env.GITHUB_SHA, image: process.env.ImageVersion,
    node: process.version, v8: process.versions.v8, cpu: cpus()[0].model,
    seed, size, warmups, iterations, results, samples
  };
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}
