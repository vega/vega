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
  const sizes = (vega, vegaCore = 1000) => ({
    vega: vega && {file: files.vega, min: 1, gzip: vega},
    vega_core: {file: files.vega_core, min: 1, gzip: vegaCore}
  });

  function run(args = [], env = {}) {
    // Drop the runner's variables so tests never write to the real job summary.
    const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GITHUB_')));
    return spawnSync(process.execPath, [script, ...args], {cwd, encoding: 'utf8', env: {...base, ...env}});
  }
  return {file, write, read, sizes, run};
}

test('measure writes sizes, Datadog measures, and a summary', t => {
  const {file, write, read, run} = fixture(t);
  write(files.vega, bundle);
  write(files.vega_core, bundle);
  const {status, stderr} = run(['--out', 'sizes.json', '--measures-file', 'measures.json', '--summary'],
    {GITHUB_STEP_SUMMARY: file('summary.md')});
  assert.equal(status, 0, stderr);
  assert.deepEqual(JSON.parse(read('sizes.json')).vega, {file: files.vega, min: bundle.length, gzip});
  assert.deepEqual(JSON.parse(read('measures.json')), {
    'bundle.vega.gzip_size': gzip,
    'bundle.vega.min_size': bundle.length,
    'bundle.vega_core.gzip_size': gzip,
    'bundle.vega_core.min_size': bundle.length
  });
  assert.match(read('summary.md'), /\| `packages\/vega\/build\/vega\.min\.js` \| .* \|/);
});

test('measure explains how to build missing bundles unless they may be missing', t => {
  const {write, read, run} = fixture(t);
  write(files.vega, bundle);
  const missing = run();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Cannot read packages\/vega\/build\/vega-core\.min\.js .*npx lerna run build --scope vega/);
  assert.equal(run(['--allow-missing', '--out', 'sizes.json']).status, 0);
  assert.equal(JSON.parse(read('sizes.json')).vega_core, null);
});

test('compare passes growth within the budget and new bundles', t => {
  const {file, write, read, sizes, run} = fixture(t);
  write('base.json', sizes(null, 1000));
  write('head.json', sizes(1000, 1005));
  const {status, stderr} = run(['compare', 'base.json', 'head.json'], {GITHUB_STEP_SUMMARY: file('summary.md')});
  assert.equal(status, 0, stderr);
  assert.match(read('summary.md'), /vega\.min\.js` \| none \| 1,000 B \| new \| ✅/);
  assert.match(read('summary.md'), /vega-core\.min\.js` \| 1,000 B \| 1,005 B \| \+5 B \(\+0\.50%\) \| ✅/);
});

test('compare fails growth above the budget unless it is approved', t => {
  const {write, sizes, run} = fixture(t);
  write('base.json', sizes(1000));
  write('head.json', sizes(1006));

  const failed = run(['compare', 'base.json', 'head.json'], {GITHUB_ACTIONS: 'true'});
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /vega\.min\.js grows by \+6 B \(\+0\.60%\) .* add the 'bundle-size-approved' label/);
  assert.match(failed.stdout, /^::error title=Bundle size budget exceeded::.*\+0\.60%25/m);

  const approved = run(['compare', 'base.json', 'head.json', '--allow-growth'], {GITHUB_ACTIONS: 'true'});
  assert.equal(approved.status, 0, approved.stderr);
  assert.match(approved.stdout, /^::warning title=Bundle size growth approved::.*Allowed by the 'bundle-size-approved' label/m);
});

test('compare fails when a measurement is missing', t => {
  const {write, sizes, run} = fixture(t);
  write('head.json', sizes(1000));
  const {status, stderr} = run(['compare', 'base.json', 'head.json', '--allow-growth']);
  assert.equal(status, 1);
  assert.match(stderr, /Cannot read the base bundle sizes from base\.json/);
});
