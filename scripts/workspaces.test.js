import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {workspacePackages} from './workspace-graph.js';
import {runScript} from './workspaces.js';

function workspace(t, packages) {
  const dir = mkdtempSync(path.join(tmpdir(), 'vega-workspaces-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({private: true, workspaces: ['packages/*']}));
  for (const [name, manifest] of Object.entries(packages)) {
    mkdirSync(path.join(dir, 'packages', name), {recursive: true});
    writeFileSync(path.join(dir, 'packages', name, 'package.json'), JSON.stringify({name, version: '1.0.0', ...manifest}));
  }
  return dir;
}

test('runScript waits for dependencies, even through packages without the script', async t => {
  const build = 'node ../../log.js start && node ../../log.js end';
  const dir = workspace(t, {
    app: {dependencies: {types: '1.0.0'}, scripts: {build}},
    types: {dependencies: {util: '1.0.0'}},
    util: {scripts: {build}},
    other: {scripts: {build}}
  });
  // Appends "<event> <package>" to log.txt. Starting takes 200 ms so that
  // packages running in parallel overlap.
  writeFileSync(path.join(dir, 'log.js'), `
    const event = process.argv[2];
    require('fs').appendFileSync(__dirname + '/log.txt', event + ' ' + process.env.npm_package_name + '\\n');
    if (event === 'start') setTimeout(() => {}, 200);
  `);

  const result = await runScript('build', workspacePackages(dir), {concurrency: 2});
  assert.deepEqual(result, {ran: 3, failed: [], notStarted: []});
  const log = readFileSync(path.join(dir, 'log.txt'), 'utf8').trim().split('\n');
  assert.ok(log.indexOf('end util') < log.indexOf('start app'), log.join(', '));
  // `other` has no dependencies, so it runs alongside `util`.
  assert.ok(log.indexOf('start other') < log.indexOf('end util'), log.join(', '));
});

test('runScript prefixes output lines and writes them while packages run', async t => {
  const dir = workspace(t, {
    app: {scripts: {build: 'node ../../talk.js'}},
    lib: {scripts: {build: 'exit 0'}} // Prefixes are only added with more than one package.
  });
  // Writes "first line" in two chunks, then waits for the test to see it before
  // writing a last line with no newline. If runScript held output until the
  // package exited, this would time out and fail.
  writeFileSync(path.join(dir, 'talk.js'), `
    const fs = require('fs');
    process.stdout.write('first ');
    setTimeout(() => process.stdout.write('line\\n'), 50);
    const timer = setInterval(() => {
      if (!fs.existsSync(__dirname + '/seen')) return;
      clearInterval(timer);
      process.stdout.write('last');
    }, 20);
    setTimeout(() => process.exit(1), 5000).unref();
  `);

  let stdout = '';
  let stderr = '';
  const result = await runScript('build', workspacePackages(dir), {
    concurrency: 2,
    stdout: {write(text) {
      stdout += text;
      if (stdout.includes('[app] first line\n')) writeFileSync(path.join(dir, 'seen'), '');
    }},
    stderr: {write(text) { stderr += text; }}
  });
  assert.deepEqual(result, {ran: 2, failed: [], notStarted: []}, stderr);
  assert.ok(stdout.includes('[app] first line\n'), stdout);
  assert.ok(stdout.includes('[app] last\n'), stdout);
  for (const line of stdout.split('\n').filter(Boolean)) assert.match(line, /^\[(app|lib)\] /);
});

test('runScript starts no new packages after a failure', async t => {
  const dir = workspace(t, {
    a: {scripts: {build: 'exit 1'}},
    b: {scripts: {build: 'exit 0'}}
  });
  const result = await runScript('build', workspacePackages(dir), {concurrency: 1});
  assert.deepEqual(result, {ran: 1, failed: ['a'], notStarted: ['b']});
});
