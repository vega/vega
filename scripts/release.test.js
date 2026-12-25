import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {parse} from 'yaml';

function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-release-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const docs = path.join(cwd, 'docs/_data/versions.yml');
  function write(file, data) {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), {recursive: true});
    writeFileSync(target, JSON.stringify(data));
  }
  write('package.json', {workspaces: ['packages/*']});
  for (const name of ['vega', 'vega-schema', 'vega-cli', 'other']) {
    const dependencies = name === 'vega-cli' ? {vega: '6.4.4'} : {};
    write(`packages/${name}/package.json`, {name, version: name === 'other' ? '2.0.0' : '6.4.4', dependencies});
  }
  write('docs/_data/versions.yml', {vega__latest: '6.4.4', vega: '6', schema: '6'});
  const git = (...args) => execFileSync('git', args, {cwd});
  git('init', '-q');
  git('add', '.');
  // Use a synthetic fixture so CI needs no Git identity or signing setup.
  const tree = git('write-tree').toString().trim();
  const identity = 'Fixture <fixture@example.com> 1000000000 +0000';
  const input = `tree ${tree}\nauthor ${identity}\ncommitter ${identity}\n\nbaseline\n`;
  const commit = execFileSync('git', ['hash-object', '-w', '-t', 'commit', '--stdin'], {cwd, input});
  git('update-ref', 'HEAD', commit.toString().trim());
  git('tag', 'v6.4.4');

  function run(script, ...args) {
    return spawnSync(process.execPath, [path.join(import.meta.dirname, script), ...args], {cwd, encoding: 'utf8'});
  }
  return {
    docs, write,
    check: (...args) => run('check-release.js', ...args),
    plan(version) {
      const result = run('plan-release.js', version, '--write');
      assert.equal(result.status, 0, result.stderr);
      return parse(readFileSync(docs, 'utf8'));
    }
  };
}

test('affected packages must advance beyond the tagged version', t => {
  const {write, check} = fixture(t);
  for (const version of ['1.0.0', '2.0.0', '2.0.0-rc.1']) {
    write('packages/other/package.json', {name: 'other', version});
    const result = check();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /other .* must exceed 2\.0\.0/);
  }
});

test('release branch requires a matching, newer Vega version even with no changes', t => {
  const {check, plan} = fixture(t);
  assert.equal(check().status, 0);
  assert.match(check('--expected', '6.4.5').stderr, /Expected vega 6\.4\.5/);
  assert.match(check('--expected', '6.4.4').stderr, /must exceed 6\.4\.4/);
  plan('6.4.5');
  assert.equal(check('--expected', '6.4.5').status, 0);
});

test('only stable releases advance the docs major aliases', t => {
  const {plan, check, docs} = fixture(t);
  assert.deepEqual(plan('7.0.0-rc.1'), {vega__latest: '7.0.0-rc.1', vega: '6', schema: '6'});
  assert.equal(check('--expected', '7.0.0-rc.1').status, 0);
  assert.deepEqual(plan('7.0.0'), {vega__latest: '7.0.0', vega: '7', schema: '7'});
  assert.equal(check('--expected', '7.0.0').status, 0);
  writeFileSync(docs, 'vega__latest: "7.0.0"\nvega: "6"\nschema: "6"\n');
  const result = check('--markdown');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /expected vega 7/);
  assert.match(result.stderr, /expected schema 7/);
});
