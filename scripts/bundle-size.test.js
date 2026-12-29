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

function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-bundle-size-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  mkdirSync(path.join(cwd, buildDir), {recursive: true});
  writeFileSync(path.join(cwd, vegaFile), vega);
  return cwd;
}

test('measure writes Datadog measures and a summary', t => {
  const cwd = fixture(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const measuresFile = path.join(cwd, 'measures.json');
  writeFileSync(path.join(cwd, coreFile), core);
  const vegaGzip = gzipSync(vega, {level: 9}).length;
  const coreGzip = gzipSync(core, {level: 9}).length;
  measure({root: cwd, measuresFile, summaryFile});
  assert.deepEqual(JSON.parse(readFileSync(measuresFile, 'utf8')), {
    'bundle.vega.gzip_size': vegaGzip,
    'bundle.vega.min_size': vega.length,
    'bundle.vega_core.gzip_size': coreGzip,
    'bundle.vega_core.min_size': core.length
  });
  const rows = readFileSync(summaryFile, 'utf8').split('\n').filter(line => line.startsWith('| `'));
  assert.deepEqual(rows, [
    `| \`${vegaFile}\` | ${vega.length} B | ${vegaGzip} B |`,
    `| \`${coreFile}\` | ${core.length} B | ${coreGzip} B |`
  ]);
});

test('measure explains how to build missing bundles', t => {
  const root = fixture(t);
  assert.throws(() => measure({root}),
    /Cannot read packages\/vega\/build\/vega-core\.min\.js .*npx lerna run build --scope vega/);
});
