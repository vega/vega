import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {runScript, selectPackages, workspacePackages} from './workspaces.js';

// `node ../../log.js <event>` appends "<event> <package>" to log.txt in the
// workspace root. A start event takes 200 ms so that other packages can overlap.
function workspace(t, packages) {
  const dir = mkdtempSync(path.join(tmpdir(), 'vega-workspaces-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({private: true, workspaces: ['packages/*']}));
  writeFileSync(path.join(dir, 'log.js'), [
    'const event = process.argv[2];',
    "require('fs').appendFileSync(__dirname + '/log.txt', `${event} ${process.env.npm_package_name}\\n`);",
    "if (event === 'start') setTimeout(() => {}, 200);"
  ].join('\n'));
  for (const [name, manifest] of Object.entries(packages)) {
    mkdirSync(path.join(dir, 'packages', name), {recursive: true});
    writeFileSync(path.join(dir, 'packages', name, 'package.json'), JSON.stringify({name, version: '1.0.0', ...manifest}));
  }
  return dir;
}

function logScript(exitCode = 0) {
  return `node ../../log.js start && node ../../log.js end && exit ${exitCode}`;
}

test('workspacePackages sorts dependencies first, including devDependencies', t => {
  const dir = workspace(t, {
    app: {dependencies: {lib: '1.0.0', 'left-pad': '1.0.0'}, devDependencies: {schema: '1.0.0'}},
    lib: {peerDependencies: {util: '1.0.0'}},
    schema: {private: true, optionalDependencies: {lib: '1.0.0'}},
    util: {}
  });
  const packages = workspacePackages(dir);
  assert.deepEqual(packages.map(p => p.name), ['util', 'lib', 'schema', 'app']);
  const app = packages.at(-1);
  assert.deepEqual([...app.dependsOn].sort(), ['lib', 'schema', 'util']);
  assert.equal(app.location, path.join(dir, 'packages', 'app'));
  assert.equal(app.version, '1.0.0');
  assert.equal(packages.find(p => p.name === 'schema').private, true);
});

test('workspacePackages rejects dependency cycles', t => {
  const dir = workspace(t, {
    a: {dependencies: {b: '1.0.0'}},
    b: {devDependencies: {c: '1.0.0'}},
    c: {dependencies: {a: '1.0.0'}}
  });
  assert.throws(() => workspacePackages(dir), /cycle: a -> b -> c -> a/);
});

test('selectPackages applies --scope, --ignore, and --include-dependencies', t => {
  const packages = workspacePackages(workspace(t, {
    app: {dependencies: {lib: '1.0.0'}},
    cli: {dependencies: {app: '1.0.0'}},
    lib: {dependencies: {util: '1.0.0'}},
    util: {}
  }));
  const names = options => selectPackages(packages, options).map(p => p.name);
  assert.deepEqual(names(), ['util', 'lib', 'app', 'cli']);
  assert.deepEqual(names({ignore: ['lib', 'cli']}), ['util', 'app']);
  assert.deepEqual(names({scope: ['app']}), ['app']);
  assert.deepEqual(names({scope: ['app'], includeDependencies: true}), ['util', 'lib', 'app']);
  assert.deepEqual(names({scope: ['app'], ignore: ['lib'], includeDependencies: true}), ['util', 'lib', 'app']);
  assert.throws(() => names({scope: ['missing']}), /Unknown workspace package: missing/);
});

test('runScript waits for dependencies, even through packages without the script', async t => {
  const dir = workspace(t, {
    app: {dependencies: {types: '1.0.0'}, scripts: {build: logScript()}},
    other: {scripts: {build: logScript()}},
    types: {dependencies: {util: '1.0.0'}},
    util: {scripts: {build: logScript()}}
  });
  const result = await runScript('build', workspacePackages(dir), {concurrency: 2});
  assert.deepEqual(result, {ran: 3, failed: [], skipped: []});
  const log = readFileSync(path.join(dir, 'log.txt'), 'utf8').trim().split('\n');
  assert.equal(log.length, 6);
  assert.ok(log.indexOf('end util') < log.indexOf('start app'), log.join(', '));
  // `other` has no dependencies, so it runs alongside `util`.
  assert.ok(log.indexOf('start other') < log.indexOf('end util'), log.join(', '));
});

test('runScript streams prefixed lines while packages are still running', async t => {
  const dir = workspace(t, {
    app: {scripts: {build: 'node ../../talk.js'}},
    lib: {scripts: {build: 'node ../../talk.js'}}
  });
  // Writes a line in two chunks, then waits for the test to see that line
  // before it writes its last, unterminated line and exits.
  writeFileSync(path.join(dir, 'talk.js'), [
    "const fs = require('fs');",
    'const seen = `${__dirname}/seen-${process.env.npm_package_name}`;',
    "process.stdout.write('first ');",
    'setTimeout(() => {',
    "  process.stdout.write('line\\nsecond line\\n');",
    "  process.stderr.write('warning\\n');",
    "  process.stdout.write('waiting');",
    '  const deadline = Date.now() + 5000;',
    '  const timer = setInterval(() => {',
    "    if (fs.existsSync(seen)) process.stdout.write(' done');",
    '    else if (Date.now() < deadline) return;',
    '    else process.exitCode = 1;',
    '    clearInterval(timer);',
    '  }, 20);',
    '}, 100);'
  ].join('\n'));

  let stdout = '';
  let stderr = '';
  const output = {
    stdout: {write(text) {
      stdout += text;
      for (const name of ['app', 'lib']) {
        if (stdout.includes(`[${name}] second line\n`)) writeFileSync(path.join(dir, `seen-${name}`), '');
      }
    }},
    stderr: {write(text) { stderr += text; }}
  };
  const result = await runScript('build', workspacePackages(dir), {concurrency: 2, ...output});
  assert.deepEqual(result, {ran: 2, failed: [], skipped: []}, stderr);

  for (const name of ['app', 'lib']) {
    const lines = stdout.split('\n').filter(line => line.startsWith(`[${name}] `)).map(line => line.slice(name.length + 3));
    assert.deepEqual(lines.filter(line => !line.startsWith('>') && line), ['first line', 'second line', 'waiting done']);
    assert.ok(stderr.split('\n').includes(`[${name}] warning`), stderr);
  }
  for (const line of [...stdout.split('\n'), ...stderr.split('\n')].filter(Boolean)) {
    assert.match(line, /^\[(app|lib)\] /);
  }
});

test('runScript starts no new packages after a failure', async t => {
  const dir = workspace(t, {
    app: {dependencies: {util: '1.0.0'}, scripts: {build: logScript()}},
    util: {scripts: {build: logScript(1)}}
  });
  const result = await runScript('build', workspacePackages(dir), {concurrency: 2});
  assert.deepEqual(result, {ran: 1, failed: ['util'], skipped: ['app']});
  assert.deepEqual(readFileSync(path.join(dir, 'log.txt'), 'utf8').trim().split('\n'), ['start util', 'end util']);
});
