#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Guard against partially published releases.
 *
 * CDNs such as jsDelivr (`/+esm`) bundle each package once, resolving its
 * dependency ranges at that moment, and then cache the result forever. If a
 * release publishes `vega-dataflow@6.1.4` but not the packages that depend on
 * it, those packages keep ranges like `^6.1.3`. A page that imports
 * `vega@6.4.x` then loads both `vega-dataflow@6.1.3` and `@6.1.4`. Several
 * packages assume they are singletons (the `Operator` class checked with
 * `instanceof`, the transform registry, the random generator, ...), so the
 * result is a chart that silently renders blank. See vega/vega#4483.
 *
 * To rule that out, every package must require at least the current version of
 * every workspace package it depends on. When a package is versioned, its
 * dependents must be versioned too, with their ranges raised to match.
 *
 * Usage: node scripts/check-local-dependencies.js
 */
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');

// supports the range forms used in this repo: 1.2.3, ^1.2.3, ~1.2.3
function minVersion(range) {
  const m = /^[\^~]?(\d+)\.(\d+)\.(\d+)$/.exec(range);
  return m ? m.slice(1).map(Number) : null;
}

function compare(a, b) {
  for (let i = 0; i < 3; ++i) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

function readPackages(dir) {
  const packages = {};
  for (const name of readdirSync(dir)) {
    const file = join(dir, name, 'package.json');
    if (!existsSync(file)) continue;
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    packages[pkg.name] = pkg;
  }
  return packages;
}

function checkLocalDependencies(packages) {
  const stale = [], unsupported = [], republish = new Set();
  const versions = {};
  for (const [name, pkg] of Object.entries(packages)) versions[name] = minVersion(pkg.version);

  for (const [name, pkg] of Object.entries(packages)) {
    for (const [dep, range] of Object.entries(pkg.dependencies || {})) {
      if (!packages[dep]) continue;
      const min = minVersion(range);
      if (!min) {
        unsupported.push(`${name} depends on ${dep}@${range}, a range this check does not understand`);
      } else if (compare(min, versions[dep]) < 0) {
        stale.push(`${name} depends on ${dep}@${range}, but ${dep} is at ${packages[dep].version}`);
        republish.add(name);
      }
    }
  }
  return {stale, unsupported, republish: [...republish].sort()};
}

const {stale, unsupported, republish} = checkLocalDependencies(readPackages(join(root, 'packages')));
if (!stale.length && !unsupported.length) {
  console.log('All workspace dependency ranges include the current workspace versions.');
} else {
  console.error('Workspace dependency ranges are behind the versions in this repository:\n');
  for (const line of [...stale, ...unsupported]) console.error(`  - ${line}`);
  console.error(`
Packages depending on an older release can end up bundled next to the new one
(for example in jsDelivr "+esm" builds), giving duplicate copies of packages
that must be singletons, such as vega-dataflow. That renders charts blank.

To fix: bump the version of ${republish.length} package(s) and raise each of their
workspace dependency ranges to the current version of the dependency. Bumping
a package makes its own dependents stale in turn, so repeat until this check
passes. Packages to bump:

  ${republish.join('\n  ')}
`);
  process.exitCode = 1;
}
