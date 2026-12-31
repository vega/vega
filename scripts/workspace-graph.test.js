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

test('selectPackages applies scope, ignore, and includeDependencies', t => {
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
