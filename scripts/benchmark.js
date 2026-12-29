import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {measureScatterplot, scatterplotFixture} from './benchmarks/scatterplot.js';

const warmups = 5;
const iterations = 15;
// Three is the smallest sample whose median resists one unusually slow process.
const processCount = 3;
const millisecondsPerSecond = 1_000;
// Case names read as <suite>_<impl>[_<variant>], for example
// compare_calls_codegen_date_nested. A name without an implementation mode
// is its own suite.
const implementations = new Set(['codegen', 'generic', 'compiled', 'interpreted', 'ast', 'default']);
const defaultTag = 'default';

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

async function collectSamples() {
  const vega = await import('vega');
  const {
    measureCompiledFormula, measureInterpretedFormula, measureFormulaParseAndInsert
  } = await import('./benchmarks/formula.js');
  const {
    measureSortAndCompare, measureMixedSortAndCompare, measureNestedSortAndCompare,
    measureDateSortAndCompare, measureRuntimeAccessors
  } = await import('./benchmarks/sort.js');
  const {measureTransformMarshall} = await import('./benchmarks/marshall.js');
  const {measureJsonCopy} = await import('./benchmarks/loader.js');
  const {measureScaleLookupUpdate} = await import('./benchmarks/encode.js');
  const {measureEventStreams} = await import('./benchmarks/events.js');
  const {measureFacetSubflowInit} = await import('./benchmarks/facet.js');
  const logger = vega.logger(vega.Error, undefined, (_, level, args) => {
    throw new Error(args.join(' '));
  });

  const samples = {};
  // Each workload returns elapsed milliseconds keyed by case name.
  const workloads = [
    measureScatterplot,
    measureCompiledFormula,
    measureInterpretedFormula,
    measureFormulaParseAndInsert,
    measureSortAndCompare,
    measureMixedSortAndCompare,
    measureNestedSortAndCompare,
    measureDateSortAndCompare,
    measureRuntimeAccessors,
    measureTransformMarshall,
    measureJsonCopy,
    measureScaleLookupUpdate,
    measureEventStreams,
    measureFacetSubflowInit
  ];
  for (const measure of workloads) {
    for (let i = 0; i < warmups; ++i) {
      await measure(vega, logger);
    }

    for (let i = 0; i < iterations; ++i) {
      const timings = await measure(vega, logger);
      for (const [name, ms] of Object.entries(timings)) {
        (samples[name] ??= []).push(ms);
      }
    }
  }
  return samples;
}

function median(values) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
}

function caseTags(name) {
  const parts = name.split('_');
  const index = parts.findIndex(part => implementations.has(part));
  if (index < 1) return {suite: name, impl: defaultTag, variant: defaultTag};
  return {
    suite: parts.slice(0, index).join('_'),
    impl: parts[index],
    variant: parts.slice(index + 1).join('_') || defaultTag
  };
}

function runBenchmarkSuite() {
  // Repeat serially in fresh processes to capture variation between V8 instances.
  const samples = Array.from({length: processCount}, () => JSON.parse(
    execFileSync(process.execPath, [process.argv[1], '--sample'], {encoding: 'utf8'})
  ));
  const results = Object.keys(samples[0]).map(name => {
    const medians = samples.map(run => median(run[name]));
    return {name, ...caseTags(name), medians, duration: median(medians)};
  });
  // Dashboards group cases by these tags. Check that each case has its own combination.
  const tagSets = new Set(results.map(({suite, impl, variant}) => `${suite}/${impl}/${variant}`));
  assert.equal(tagSets.size, results.length, 'Each case needs a distinct suite, impl, and variant.');
  return {
    schema: 'v1', timestamp: Math.floor(Date.now() / millisecondsPerSecond), unit: 'millisecond',
    sha: process.env.GITHUB_SHA, image: process.env.ImageVersion,
    node: process.version, v8: process.versions.v8, cpu: cpus()[0].model,
    ...scatterplotFixture, warmups, iterations, results, samples
  };
}

function datadogMetrics(report) {
  const major = report.node.slice(1).split('.')[0];
  return {
    series: report.results.map(({name, suite, impl, variant}) => ({
      metric: 'vega.benchmark.duration_ms',
      points: [[report.timestamp, report.samples.flatMap(run => run[name])]],
      tags: [
        'service:vega', 'env:ci', `schema:${report.schema}`, `runtime:node${major}`,
        'runner:linux_x64', 'cadence:scheduled', `case:${name}`,
        `suite:${suite}`, `impl:${impl}`, `variant:${variant}`
      ]
    }))
  };
}

await main(process.argv[2]);
