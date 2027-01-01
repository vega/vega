import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {selectPackages, workspacePackages} from './workspace-graph.js';

function workspace(t, packages) {
  const dir = mkdtempSync(path.join(tmpdir(), 'vega-workspace-graph-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({private: true, workspaces: ['packages/*']}));
  for (const [name, manifest] of Object.entries(packages)) {
    mkdirSync(path.join(dir, 'packages', name), {recursive: true});
    writeFileSync(path.join(dir, 'packages', name, 'package.json'), JSON.stringify({name, version: '1.0.0', ...manifest}));
  }
  return dir;
}

test('workspacePackages sorts dependencies first, including devDependencies', t => {
  const packages = workspacePackages(workspace(t, {
    app: {dependencies: {'left-pad': '1.0.0'}, devDependencies: {lib: '1.0.0'}},
    lib: {dependencies: {util: '1.0.0'}},
    util: {}
  }));
  assert.deepEqual(packages.map(p => p.name), ['util', 'lib', 'app']);
  assert.deepEqual([...packages[2].dependsOn], ['lib', 'util']);
});

test('workspacePackages rejects dependency cycles', t => {
  const dir = workspace(t, {a: {dependencies: {b: '1.0.0'}}, b: {dependencies: {a: '1.0.0'}}});
  assert.throws(() => workspacePackages(dir), /cycle: a -> b -> a/);
});

test('selectPackages applies scope, ignore, and includeDependencies', t => {
  const packages = workspacePackages(workspace(t, {
    app: {dependencies: {lib: '1.0.0'}},
    lib: {dependencies: {util: '1.0.0'}},
    util: {}
  }));
  const names = options => selectPackages(packages, options).map(p => p.name);
  assert.deepEqual(names({ignore: ['lib']}), ['util', 'app']);
  assert.deepEqual(names({scope: ['app']}), ['app']);
  assert.deepEqual(names({scope: ['app'], includeDependencies: true}), ['util', 'lib', 'app']);
  assert.throws(() => names({scope: ['typo']}), /Unknown workspace package: typo/);
});
