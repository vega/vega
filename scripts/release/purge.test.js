import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

function fixture(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-purge-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const mocks = path.join(cwd, 'mocks.sh');
  const lookups = path.join(cwd, 'lookups.txt');
  const requests = path.join(cwd, 'requests.txt');
  writeFileSync(mocks, String.raw`
npm() {
  printf '%s\n' "$*" >> "$PURGE_TEST_LOOKUPS"
  if [[ "$PURGE_TEST_NPM_STATUS" -ne 0 ]]; then
    return "$PURGE_TEST_NPM_STATUS"
  fi
  printf '%s\n' "$PURGE_TEST_VERSION"
}
curl() {
  local url
  for url in "$@"; do :; done
  printf '%s\n' "$url" >> "$PURGE_TEST_REQUESTS"
  printf '{"status":"finished"}\n'
  return "$PURGE_TEST_CURL_STATUS"
}
`);
  const lines = file => existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : [];
  return {
    lookups: () => lines(lookups),
    requests: () => lines(requests),
    run(args, env = {}) {
      return spawnSync('bash', [path.join(import.meta.dirname, 'purge.sh'), ...args], {
        cwd,
        encoding: 'utf8',
        env: {
          ...process.env,
          BASH_ENV: mocks,
          PURGE_TEST_LOOKUPS: lookups,
          PURGE_TEST_REQUESTS: requests,
          PURGE_TEST_VERSION: '6.4.6',
          PURGE_TEST_NPM_STATUS: '0',
          PURGE_TEST_CURL_STATUS: '0',
          ...env
        }
      });
    }
  };
}

for (const [name, version] of [['vega', '6.4.6'], ['vega-lite', '6.5.0'], ['vega-embed', '8.0.2']]) {
  test(`purges ${name} aliases and entry points`, t => {
    const {run, lookups, requests} = fixture(t);
    const bundle = `build/${name}.min.js`;
    const result = run([name, '/' + bundle], {PURGE_TEST_VERSION: version});
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(lookups(), [`view ${name}@latest version`]);
    const expected = ['', '@' + version.split('.')[0], '@latest', '@' + version]
      .flatMap(alias => ['', '/' + bundle, '/+esm']
        .map(entry => `https://purge.jsdelivr.net/npm/${name}${alias}${entry}`));
    assert.deepEqual(requests(), expected);
  });
}

test('rejects missing or extra arguments before making requests', t => {
  const {run, lookups, requests} = fixture(t);
  for (const args of [[], ['vega'], ['vega', 'build/vega.min.js', 'extra'], ['', 'bundle.js'], ['vega', '/']]) {
    const result = run(args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Usage:/);
  }
  assert.deepEqual(lookups(), []);
  assert.deepEqual(requests(), []);
});

test('stops when npm lookup fails', t => {
  const {run, requests} = fixture(t);
  const result = run(['vega', 'build/vega.min.js'], {PURGE_TEST_NPM_STATUS: '42'});
  assert.equal(result.status, 42);
  assert.deepEqual(requests(), []);
});

test('rejects an empty latest version', t => {
  const {run, requests} = fixture(t);
  const result = run(['vega', 'build/vega.min.js'], {PURGE_TEST_VERSION: ''});
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Could not resolve the latest version/);
  assert.deepEqual(requests(), []);
});

test('stops after the first failed HTTP request', t => {
  const {run, requests} = fixture(t);
  const result = run(['vega', 'build/vega.min.js'], {PURGE_TEST_CURL_STATUS: '22'});
  assert.equal(result.status, 22);
  assert.deepEqual(requests(), ['https://purge.jsdelivr.net/npm/vega']);
});
