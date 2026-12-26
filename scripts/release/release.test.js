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
  const docs = 'docs/_data/versions.yml';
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
  write(docs, {vega__latest: '6.4.4', vega: '6', schema: '6'});
  const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
  git('init', '-q');
  git('add', '.');
  // Create fixture commits without relying on Git identity or signing settings.
  function commit(message, parent) {
    const tree = git('write-tree');
    const identity = 'Fixture <fixture@example.com> 1000000000 +0000';
    const input = `tree ${tree}\n${parent ? `parent ${parent}\n` : ''}author ${identity}\ncommitter ${identity}\n\n${message}\n`;
    const sha = execFileSync('git', ['hash-object', '-w', '-t', 'commit', '--stdin'], {cwd, input}).toString().trim();
    git('update-ref', 'HEAD', sha);
    return sha;
  }
  commit('baseline');
  git('tag', 'v6.4.4');

  function run(script, args, errors = [], env = process.env) {
    const file = path.join(import.meta.dirname, script);
    const {status, stderr, stdout} = spawnSync(process.execPath, [file, ...args], {cwd, env, encoding: 'utf8'});
    assert.equal(status, errors.length ? 1 : 0, stderr || args.join(' '));
    for (const error of errors) assert.match(stderr, error);
    return stdout;
  }
  return {
    write,
    check: (args = [], ...errors) => run('check.js', args, errors),
    changelog(pulls) {
      const merged = pulls.map(pr => ({
        ...pr,
        merged_at: '2001-09-09T01:46:40Z',
        merge_commit_sha: commit(pr.title, git('rev-parse', 'HEAD'))
      }));
      writeFileSync(path.join(cwd, 'gh'), `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(JSON.stringify(merged))});\n`, {mode: 0o755});
      return run('changelog.js', [], [], {...process.env, PATH: [cwd, process.env.PATH].join(path.delimiter)});
    },
    plan(version) {
      run('plan.js', [version, '--write']);
      return parse(readFileSync(path.join(cwd, docs), 'utf8'));
    }
  };
}

for (const version of ['1.0.0', '2.0.0', '2.0.0-rc.1']) {
  test(`rejects ${version} for a package last released at 2.0.0`, t => {
    const {write, check} = fixture(t);
    write('packages/other/package.json', {name: 'other', version, description: 'Changed'});
    check([], /other .* must exceed 2\.0\.0/);
  });
}

test('a release branch must match Vega and advance the version', t => {
  const {check, plan} = fixture(t);
  check();
  check(['--expected', '6.4.4'], /must exceed 6\.4\.4/);
  plan('6.4.5');
  check(['--expected', '6.4.6'], /Expected vega 6\.4\.6/);
});

test('only stable releases advance the docs major aliases', t => {
  const {plan, check, write} = fixture(t);
  for (const [version, major] of [['7.0.0-rc.1', '6'], ['7.0.0', '7']]) {
    assert.deepEqual(plan(version), {vega__latest: version, vega: major, schema: major});
    check(['--expected', version]);
  }
  write('docs/_data/versions.yml', {vega__latest: '7.0.0', vega: '6', schema: '6'});
  check(['--markdown'], /expected vega 7/, /expected schema 7/);
});

test('changelog credits human authors compactly and lists each author once', t => {
  const {changelog} = fixture(t);
  const bot = {number: 4, title: 'chore: update dependencies', login: 'dependabot[bot]', type: 'Bot'};
  const draft = changelog([
    {number: 1, title: 'feat: add a feature', login: 'zoe', type: 'User'},
    {number: 2, title: 'fix: fix a bug', login: 'zoe', type: 'User'},
    {number: 3, title: 'docs: clarify usage', login: 'alex', type: 'User'},
    bot
  ]);
  assert.match(draft, /- feat: add a feature \(#1\) \(@zoe\)\n/);
  assert.match(draft, /- fix: fix a bug \(#2\) \(@zoe\)\n/);
  assert.match(draft, /- chore: update dependencies \(#4\)\n/);
  assert.match(draft, /## Authors: 2\n\n- @alex\n- @zoe\n\n## Package versions/);
  assert.doesNotMatch(changelog([bot]), /## Authors:/);
});
