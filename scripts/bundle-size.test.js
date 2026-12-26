import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {gzipSync} from 'node:zlib';

const script = path.join(import.meta.dirname, 'bundle-size.js');
const files = {vega: 'packages/vega/build/vega.min.js', vega_core: 'packages/vega/build/vega-core.min.js'};
const bundle = Buffer.from('function vega(){return "vega"}\n'.repeat(500));
const gzip = gzipSync(bundle, {level: 9}).length;

function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-bundle-size-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const file = name => path.join(cwd, name);
  const write = (name, data) => {
    mkdirSync(path.dirname(file(name)), {recursive: true});
    writeFileSync(file(name), typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
  };
  const read = name => readFileSync(file(name), 'utf8');

  function run(args = [], env = {}) {
    // Drop the runner's variables so tests never write to the real job summary.
    const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GITHUB_')));
    return spawnSync(process.execPath, [script, ...args], {cwd, encoding: 'utf8', env: {...base, ...env}});
  }
  return {file, write, read, run};
}

test('measure writes Datadog measures and a summary', t => {
  const {file, write, read, run} = fixture(t);
  write(files.vega, bundle);
  write(files.vega_core, bundle);
  const {status, stderr} = run(['--measures-file', 'measures.json', '--summary'],
    {GITHUB_STEP_SUMMARY: file('summary.md')});
  assert.equal(status, 0, stderr);
  assert.deepEqual(JSON.parse(read('measures.json')), {
    'bundle.vega.gzip_size': gzip,
    'bundle.vega.min_size': bundle.length,
    'bundle.vega_core.gzip_size': gzip,
    'bundle.vega_core.min_size': bundle.length
  });
  assert.match(read('summary.md'), /\| `packages\/vega\/build\/vega\.min\.js` \| .* \|/);
});

test('measure explains how to build missing bundles', t => {
  const {write, run} = fixture(t);
  write(files.vega, bundle);
  const {status, stderr} = run();
  assert.equal(status, 1);
  assert.match(stderr, /Cannot read packages\/vega\/build\/vega-core\.min\.js .*npx lerna run build --scope vega/);
});
