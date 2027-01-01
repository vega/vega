import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {gzipSync} from 'node:zlib';
import {measure} from './bundle-size.js';

const buildDir = 'packages/vega/build';
const vegaFile = `${buildDir}/vega.min.js`;
const coreFile = `${buildDir}/vega-core.min.js`;
const vega = Buffer.from('function vega(){return "vega"}\n');
const core = Buffer.from('export const core = true;\n');

function createBuild(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-bundle-size-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  mkdirSync(path.join(cwd, buildDir), {recursive: true});
  writeFileSync(path.join(cwd, vegaFile), vega);
  writeFileSync(path.join(cwd, coreFile), core);
  return cwd;
}

const vegaGzip = gzipSync(vega, {level: 9}).length;
const coreGzip = gzipSync(core, {level: 9}).length;
const measures = {
  'bundle.vega.gzip_size': vegaGzip,
  'bundle.vega.min_size': vega.length,
  'bundle.vega_core.gzip_size': coreGzip,
  'bundle.vega_core.min_size': core.length
};
const summaryRows = summary => summary.split('\n').filter(line => line.startsWith('| `'));
const currentRows = [
  `| \`${vegaFile}\` | ${vega.length} B | ${vegaGzip} B |`,
  `| \`${coreFile}\` | ${core.length} B | ${coreGzip} B |`
];

test('measure writes Datadog measures and a summary', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const measuresFile = path.join(cwd, 'measures.json');
  measure({root: cwd, measuresFile, summaryFile});
  assert.deepEqual(JSON.parse(readFileSync(measuresFile, 'utf8')), measures);
  assert.deepEqual(summaryRows(readFileSync(summaryFile, 'utf8')), currentRows);
});

test('measure charts changes of at least 1 KiB and reports all four deltas', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  const largerVega = Buffer.alloc(2048, 32);
  const largerVegaGzip = gzipSync(largerVega, {level: 9}).length;
  writeFileSync(path.join(cwd, vegaFile), largerVega);
  writeFileSync(baselineFile, JSON.stringify({
    ...measures,
    'bundle.vega.min_size': 1024,
    'bundle.vega.gzip_size': largerVegaGzip + 1023,
    'bundle.vega_core.gzip_size': coreGzip + 2048
  }));

  measure({root: cwd, summaryFile, baselineFile});
  const summary = readFileSync(summaryFile, 'utf8');
  assert.match(summary, /x-axis \["vega minified \(\+1,024 B\)","vega-core min \+ gzip \(-2,048 B\)"\]/);
  assert.match(summary, /bar \[1024,2048\]/);
  assert.deepEqual(summaryRows(summary), [
    `| \`${vegaFile}\` | Minified | 1,024 B | 2,048 B | +1,024 B |`,
    `| \`${vegaFile}\` | Min + gzip | ${(largerVegaGzip + 1023).toLocaleString('en-US')} B | ${largerVegaGzip} B | -1,023 B |`,
    `| \`${coreFile}\` | Minified | ${core.length} B | ${core.length} B | 0 B |`,
    `| \`${coreFile}\` | Min + gzip | ${(coreGzip + 2048).toLocaleString('en-US')} B | ${coreGzip} B | -2,048 B |`
  ]);
});

test('measure reports small changes without a chart', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  writeFileSync(baselineFile, JSON.stringify({
    ...measures,
    'bundle.vega.min_size': vega.length - 4,
    'bundle.vega_core.gzip_size': coreGzip + 3
  }));

  measure({root: cwd, summaryFile, baselineFile});
  const summary = readFileSync(summaryFile, 'utf8');
  assert.match(summary, /All bundle size changes are below 1 KiB/);
  assert.doesNotMatch(summary, /```mermaid/);
  assert.deepEqual(summaryRows(summary), [
    `| \`${vegaFile}\` | Minified | ${vega.length - 4} B | ${vega.length} B | +4 B |`,
    `| \`${vegaFile}\` | Min + gzip | ${vegaGzip} B | ${vegaGzip} B | 0 B |`,
    `| \`${coreFile}\` | Minified | ${core.length} B | ${core.length} B | 0 B |`,
    `| \`${coreFile}\` | Min + gzip | ${coreGzip + 3} B | ${coreGzip} B | -3 B |`
  ]);
});

test('measure reports current sizes when the baseline is missing or invalid', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');

  for (const data of [undefined, '{', '{}', JSON.stringify({...measures, 'bundle.vega.min_size': -1})]) {
    if (data !== undefined) writeFileSync(baselineFile, data);
    measure({root: cwd, summaryFile, baselineFile});
    const summary = readFileSync(summaryFile, 'utf8');
    assert.match(summary, /No bundle size baseline available/);
    assert.deepEqual(summaryRows(summary), currentRows);
    rmSync(summaryFile);
  }
});
