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

test('measure charts changes meeting both thresholds and reports all four deltas', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  const largerVega = Buffer.alloc(206848, 32);
  const largerVegaGzip = gzipSync(largerVega, {level: 9}).length;
  writeFileSync(path.join(cwd, vegaFile), largerVega);
  writeFileSync(baselineFile, JSON.stringify({
    ...measures,
    'bundle.vega.min_size': 204800, // A 2048-byte increase is exactly 1%.
    'bundle.vega.gzip_size': largerVegaGzip + 2047,
    'bundle.vega_core.gzip_size': coreGzip + 2048
  }));

  measure({root: cwd, summaryFile, baselineFile});
  const summary = readFileSync(summaryFile, 'utf8');
  assert.match(summary, /Changes of at least 1% and 2 KiB/);
  assert.match(summary, /x-axis \["vega minified \(\+2,048 B\)","vega-core min \+ gzip \(-2,048 B\)"\]/);
  assert.match(summary, /bar \[2048,2048\]/);
  assert.deepEqual(summaryRows(summary), [
    `| \`${vegaFile}\` | Minified | 204,800 B | 206,848 B | +2,048 B |`,
    `| \`${vegaFile}\` | Min + gzip | ${(largerVegaGzip + 2047).toLocaleString('en-US')} B | ${largerVegaGzip} B | -2,047 B |`,
    `| \`${coreFile}\` | Minified | ${core.length} B | ${core.length} B | 0 B |`,
    `| \`${coreFile}\` | Min + gzip | ${(coreGzip + 2048).toLocaleString('en-US')} B | ${coreGzip} B | -2,048 B |`
  ]);
});

test('measure requires both the percentage and byte thresholds for a chart', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  const largerVega = Buffer.alloc(206849, 32);
  const largerVegaGzip = gzipSync(largerVega, {level: 9}).length;
  writeFileSync(path.join(cwd, vegaFile), largerVega);
  writeFileSync(baselineFile, JSON.stringify({
    ...measures,
    'bundle.vega.min_size': 204801, // Meets the byte floor, just below 1%.
    'bundle.vega.gzip_size': largerVegaGzip + 2047, // Exceeds 1%, below the byte floor.
    'bundle.vega_core.gzip_size': coreGzip + 3
  }));

  measure({root: cwd, summaryFile, baselineFile});
  const summary = readFileSync(summaryFile, 'utf8');
  assert.match(summary, /No bundle size change meets both chart thresholds of 1% and 2 KiB/);
  assert.doesNotMatch(summary, /```mermaid/);
  assert.deepEqual(summaryRows(summary), [
    `| \`${vegaFile}\` | Minified | 204,801 B | 206,849 B | +2,048 B |`,
    `| \`${vegaFile}\` | Min + gzip | ${(largerVegaGzip + 2047).toLocaleString('en-US')} B | ${largerVegaGzip} B | -2,047 B |`,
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
