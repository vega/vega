import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {gzipSync} from 'node:zlib';

const script = path.join(import.meta.dirname, 'bundle-size.js');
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

function run(cwd, args = [], summary = '') {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
    env: {...process.env, GITHUB_STEP_SUMMARY: summary}
  });
}

test('measure writes Datadog measures and a summary', t => {
  const cwd = fixture(t);
  const summary = path.join(cwd, 'summary.md');
  writeFileSync(path.join(cwd, coreFile), core);
  const vegaGzip = gzipSync(vega, {level: 9}).length;
  const coreGzip = gzipSync(core, {level: 9}).length;
  const {status, stderr} = run(cwd, ['--measures-file', 'measures.json', '--summary'], summary);
  assert.equal(status, 0, stderr);
  assert.deepEqual(JSON.parse(readFileSync(path.join(cwd, 'measures.json'), 'utf8')), {
    'bundle.vega.gzip_size': vegaGzip,
    'bundle.vega.min_size': vega.length,
    'bundle.vega_core.gzip_size': coreGzip,
    'bundle.vega_core.min_size': core.length
  });
  const rows = readFileSync(summary, 'utf8').split('\n').filter(line => line.startsWith('| `'));
  assert.deepEqual(rows, [
    `| \`${vegaFile}\` | ${vega.length} B | ${vegaGzip} B |`,
    `| \`${coreFile}\` | ${core.length} B | ${coreGzip} B |`
  ]);
});

test('measure explains how to build missing bundles', t => {
  const {status, stderr} = run(fixture(t));
  assert.equal(status, 1);
  assert.match(stderr, /Cannot read packages\/vega\/build\/vega-core\.min\.js .*npx lerna run build --scope vega/);
});
