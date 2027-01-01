import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {parse} from 'yaml';
import {overrideWarning} from './overrides.js';
import {formatPurgeResult, purgeUrls} from './purge.js';
import {markdownChangelog, markdownTable} from './report.js';

function fixture(t, config = {}) {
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
  for (const [key, value] of Object.entries(config)) git('config', '--local', key, value);
  git('add', '.');
  // Create fixture refs without relying on Git identity or signing settings.
  const tree = git('write-tree');
  const identity = 'Fixture <fixture@example.com> 1000000000 +0000';
  const input = `tree ${tree}\nauthor ${identity}\ncommitter ${identity}\n\nbaseline\n`;
  const commit = execFileSync('git', ['hash-object', '-w', '-t', 'commit', '--stdin'], {cwd, input}).toString().trim();
  git('update-ref', 'HEAD', commit);
  git('update-ref', 'refs/tags/v6.4.4', commit);

  function run(script, args, errors = []) {
    const file = path.join(import.meta.dirname, script);
    const {status, stdout, stderr} = spawnSync(process.execPath, [file, ...args], {cwd, encoding: 'utf8'});
    assert.equal(status, errors.length ? 1 : 0, stderr || args.join(' '));
    for (const error of errors) assert.match(stderr, error);
    return stdout;
  }
  return {
    git,
    write,
    check: (args = [], ...errors) => run('check.js', args, errors),
    plan(version) {
      run('plan.js', [version, '--write']);
      return parse(readFileSync(path.join(cwd, docs), 'utf8'));
    }
  };
}

test('fixtures create lightweight tags without signing', t => {
  const {git, check} = fixture(t, {
    'commit.gpgSign': 'true',
    'tag.gpgSign': 'true',
    'gpg.format': 'openpgp',
    'gpg.program': 'false',
    'core.editor': 'false'
  });
  assert.equal(git('cat-file', '-t', 'refs/tags/v6.4.4'), 'commit');
  check();
});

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

test('changelog credits human authors compactly and lists each author once', () => {
  const report = {tag: 'v6.4.4', rows: []};
  const bot = {number: 4, title: 'chore: update dependencies', login: 'dependabot[bot]', type: 'Bot'};
  const draft = markdownChangelog(report, [
    {number: 1, title: 'feat: add a feature', login: 'zoe', type: 'User'},
    {number: 2, title: 'fix: fix a bug', login: 'zoe', type: 'User'},
    {number: 3, title: 'docs: clarify usage', login: 'alex', type: 'User'},
    bot
  ]);
  assert.match(draft, /- feat: add a feature \(#1\) \(@zoe\)\n/);
  assert.match(draft, /- fix: fix a bug \(#2\) \(@zoe\)\n/);
  assert.match(draft, /- chore: update dependencies \(#4\)\n/);
  assert.match(draft, /## Authors: 2\n\n- @alex\n- @zoe\n\n## Package versions/);
  assert.doesNotMatch(markdownChangelog(report, [bot]), /## Authors:/);
});

test('markdownTable groups direct changes separately from dependency and tracking bumps', () => {
  const onlyDirect = markdownTable({
    tag: 'v6.4.4',
    rows: [{package: 'vega', 'v6.4.4': '6.4.4', current: '6.4.5', direct: true, reason: 'Release'}]
  });
  assert.doesNotMatch(onlyDirect, /<details>/);
  assert.match(onlyDirect, /\| Package \| Previous version \| New version \| Why \|/);
  assert.match(onlyDirect, /\| `vega` \| 6\.4\.4 \| 6\.4\.5 \| Release \|/);

  const grouped = markdownTable({
    tag: 'v6.4.4',
    rows: [
      {package: 'vega', 'v6.4.4': '6.4.4', current: '6.5.0', direct: true, reason: 'Release'},
      {package: 'vega-cli', 'v6.4.4': '6.4.4', current: '6.5.0', direct: false, reason: 'Exact Vega pin'},
      {package: 'vega-schema', 'v6.4.4': '6.4.4', current: '6.5.0', direct: false, reason: 'Tracks Vega'}
    ]
  });
  assert.match(grouped, /^### Direct changes\n\n\| Package \|/);
  assert.match(grouped, /<details>\n<summary>Dependency and release-tracking bumps \(2 packages\)<\/summary>\n\n\| Package \|/);
  assert.match(grouped, /\| `vega-cli` \| 6\.4\.4 \| 6\.5\.0 \| Exact Vega pin \|/);
  assert.match(grouped, /\| `vega-schema` \| 6\.4\.4 \| 6\.5\.0 \| Tracks Vega \|/);
});

test('release:check --markdown separates direct source changes from generated version bumps', t => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-release-group-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const writeFile = (file, data) => {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), {recursive: true});
    writeFileSync(target, typeof data === 'string' ? data : JSON.stringify(data));
  };
  writeFile('package.json', {workspaces: ['packages/*']});
  writeFile('packages/vega/package.json', {name: 'vega', version: '6.4.4', dependencies: {dep: '^1.0.0'}});
  writeFile('packages/vega-schema/package.json', {name: 'vega-schema', version: '6.4.4'});
  writeFile('packages/vega-cli/package.json', {name: 'vega-cli', version: '6.4.4', dependencies: {vega: '6.4.4'}});
  writeFile('packages/other/package.json', {name: 'other', version: '2.0.0'});
  writeFile('packages/dep/package.json', {name: 'dep', version: '1.0.0', dependencies: {other: '^2.0.0'}});
  writeFile('docs/_data/versions.yml', 'vega__latest: "6.4.4"\nvega: "6"\nschema: "6"\n');
  const runGit = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
  runGit('init', '-q');
  runGit('add', '.');
  const tree = runGit('write-tree');
  const identity = 'Fixture <fixture@example.com> 1000000000 +0000';
  const commit = execFileSync(
    'git',
    ['hash-object', '-w', '-t', 'commit', '--stdin'],
    {cwd, input: `tree ${tree}\nauthor ${identity}\ncommitter ${identity}\n\nbaseline\n`}
  ).toString().trim();
  runGit('update-ref', 'HEAD', commit);
  runGit('update-ref', 'refs/tags/v6.4.4', commit);

  // Only `other` has a runtime source change.
  writeFile('packages/other/index.js', 'export const x = 1;\n');
  const runScript = (script, args) => {
    const file = path.join(import.meta.dirname, script);
    const result = spawnSync(process.execPath, [file, ...args], {cwd, encoding: 'utf8'});
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  runScript('plan.js', ['6.4.5', '--write']);
  const markdown = runScript('check.js', ['--markdown']);
  const [directSection, trackingSection] = markdown.split('<details>');
  assert.ok(trackingSection, markdown);
  assert.match(directSection, /\| `other` \| 2\.0\.0 \| 2\.0\.1 \| changed packages\/other\/index\.js \|/);
  assert.match(directSection, /\| `vega` \| 6\.4\.4 \| 6\.4\.5 \| Release \|/);
  assert.doesNotMatch(directSection, /`dep`|`vega-cli`|`vega-schema`/);
  assert.match(trackingSection, /Dependency and release-tracking bumps \(3 packages\)/);
  assert.match(trackingSection, /\| `dep` \| 1\.0\.0 \| 1\.0\.1 \| Dependency updates \|/);
  assert.match(trackingSection, /\| `vega-cli` \| 6\.4\.4 \| 6\.4\.5 \| Exact Vega pin \|/);
  assert.match(trackingSection, /\| `vega-schema` \| 6\.4\.4 \| 6\.4\.5 \| Tracks Vega \|/);
});

test('CDN purge covers every jsDelivr alias and entry point', () => {
  assert.deepEqual(purgeUrls('vega', '/build/vega.min.js', '6.4.5'), [
    'https://purge.jsdelivr.net/npm/vega',
    'https://purge.jsdelivr.net/npm/vega/build/vega.min.js',
    'https://purge.jsdelivr.net/npm/vega/+esm',
    'https://purge.jsdelivr.net/npm/vega@6',
    'https://purge.jsdelivr.net/npm/vega@6/build/vega.min.js',
    'https://purge.jsdelivr.net/npm/vega@6/+esm',
    'https://purge.jsdelivr.net/npm/vega@latest',
    'https://purge.jsdelivr.net/npm/vega@latest/build/vega.min.js',
    'https://purge.jsdelivr.net/npm/vega@latest/+esm',
    'https://purge.jsdelivr.net/npm/vega@6.4.5',
    'https://purge.jsdelivr.net/npm/vega@6.4.5/build/vega.min.js',
    'https://purge.jsdelivr.net/npm/vega@6.4.5/+esm'
  ]);
  assert.throws(() => purgeUrls('vega', 'build/vega.min.js', ''), /Could not resolve/);
});

test('CDN purge output surfaces pending status URLs and failed providers', () => {
  const url = 'https://purge.jsdelivr.net/npm/vega';
  assert.equal(formatPurgeResult(url, {status: 'finished'}), `${url}: finished`);
  assert.equal(
    formatPurgeResult(url, {id: 'abc123', status: 'pending'}),
    `${url}: pending (poll https://purge.jsdelivr.net/status/abc123)`
  );
  assert.equal(
    formatPurgeResult(url, {
      status: 'finished',
      paths: {'/npm/vega': {providers: {fastly: true, cloudflare: false}}}
    }),
    `${url}: finished (failed providers: cloudflare)`
  );
});

test('release check warns once the latest c8 no longer needs the test-exclude override', () => {
  const override = {overrides: {'test-exclude': {}}};
  const warning = (glob, minimatch, range = '^9.0.0') => overrideWarning(override, spec => spec.startsWith('c8')
    ? {version: '13.0.0', dependencies: {'test-exclude': range}}
    : {version: '9.0.0', dependencies: {glob, minimatch}});
  assert.equal(warning('^15.0.5', '^11.0.8'), undefined);
  assert.equal(warning('^15.0.14', '^10.2.2'), undefined);
  assert.equal(warning('^15.0.14', '^11.0.8', '^8.0.0'), undefined);
  assert.match(warning('^15.0.14', '^11.0.8'), /^test-exclude 9\.0\.0 and c8 13\.0\.0 no longer need/);
  assert.equal(overrideWarning({}, () => assert.fail('queried npm')), undefined);
  const lookupError = () => {
    throw new Error('Command failed: npm view c8@latest\nnpm error code ENOTFOUND\nnpm error stack');
  };
  assert.match(overrideWarning(override, lookupError), /^Could not check .*: npm error code ENOTFOUND$/);
});
