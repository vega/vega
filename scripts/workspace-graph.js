// The workspace packages and the dependencies between them.
//
// Packages load each other's build/ output through their exports, so scripts
// run and packages publish in dependency order. All dependency fields count, so
// devDependencies such as vega-schema come before vega.

import {globSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readManifest} from './read-manifest.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dependencyFields = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

// Every workspace package as {name, version, private, location, manifest,
// dependsOn}, sorted so each one comes after its workspace dependencies.
// `dependsOn` holds the names of the workspace packages it depends on, directly
// or through other workspace packages.
export function workspacePackages(dir = root) {
  const packages = new Map();
  for (const pattern of readManifest(dir).workspaces) {
    for (const file of globSync(`${pattern}/package.json`, {cwd: dir})) {
      const location = path.join(dir, path.dirname(file));
      const manifest = readManifest(location);
      packages.set(manifest.name, {
        name: manifest.name,
        version: manifest.version,
        private: !!manifest.private,
        location,
        manifest
      });
    }
  }
  const direct = new Map();
  for (const pkg of packages.values()) {
    const names = dependencyFields.flatMap(field => Object.keys(pkg.manifest[field] ?? {}));
    direct.set(pkg.name, [...new Set(names)].filter(name => name !== pkg.name && packages.has(name)).sort());
  }

  const sorted = [];
  const visiting = [];
  const done = new Set();
  function visit(pkg) {
    if (done.has(pkg.name)) return;
    if (visiting.includes(pkg.name)) {
      const cycle = [...visiting.slice(visiting.indexOf(pkg.name)), pkg.name];
      throw new Error(`Workspace packages depend on each other in a cycle: ${cycle.join(' -> ')}`);
    }
    visiting.push(pkg.name);
    for (const name of direct.get(pkg.name)) visit(packages.get(name));
    visiting.pop();
    pkg.dependsOn = new Set(direct.get(pkg.name).flatMap(name => [name, ...packages.get(name).dependsOn]));
    done.add(pkg.name);
    sorted.push(pkg);
  }
  for (const name of [...packages.keys()].sort()) visit(packages.get(name));
  return sorted;
}

// The packages named in `scope` (default: all), minus those in `ignore`, in
// dependency order. `includeDependencies` adds every dependency of the selected
// packages, even ignored ones.
export function selectPackages(packages, {scope = [], ignore = [], includeDependencies = false} = {}) {
  const known = new Set(packages.map(p => p.name));
  const unknown = [...scope, ...ignore].filter(name => !known.has(name));
  if (unknown.length) throw new Error(`Unknown workspace package: ${unknown.join(', ')}`);

  const selected = new Set(scope.length ? scope : known);
  for (const name of ignore) selected.delete(name);
  if (includeDependencies) {
    for (const pkg of packages.filter(p => selected.has(p.name))) {
      for (const name of pkg.dependsOn) selected.add(name);
    }
  }
  return packages.filter(p => selected.has(p.name));
}
