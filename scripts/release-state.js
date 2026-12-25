import {execFileSync} from 'node:child_process';
import {globSync} from 'node:fs';
import path from 'node:path';
import semver from 'semver';
import {readManifest} from './read-manifest.js';

export function docsVersions(version) {
  const versions = {vega__latest: version};
  if (!semver.prerelease(version)) {
    versions.vega = versions.schema = String(semver.major(version));
  }
  return versions;
}

function git(...args) {
  return execFileSync('git', args, {encoding: 'utf8'});
}

function manifestPatterns(workspaces) {
  return workspaces.map(pattern => pattern + '/package.json');
}

function ignored(file) {
  const parts = file.split('/');
  const name = parts.pop();
  return parts.some(dir => ['test', 'tests', 'fixtures', '__fixtures__'].includes(dir))
    || /\.test\./.test(name) || /^readme(?:\.|$)/i.test(name);
}

// Shared by the planner and checker. Simple ranges can follow a local version;
// complex ranges need a maintainer's choice if they no longer accept it.
function dependencyUpdate({name, field, dependency, range}, version) {
  if (name === 'vega-cli' && field === 'dependencies' && dependency === 'vega') {
    return {wanted: version};
  }
  const prefix = range.startsWith('~') || range.startsWith('^') ? range[0] : '';
  const minimum = range.slice(prefix.length);
  const label = `${name} ${field}.${dependency}`;
  if (semver.valid(minimum) && /^\d/.test(minimum)) {
    if (semver.gt(minimum, version)) return {error: `${label}: ${range} exceeds ${version}.`};
    return {wanted: prefix + version};
  }
  if (!semver.satisfies(version, range)) return {error: `${label}: ${range} does not accept ${version}.`};
  return {warning: `Review complex range ${label}: ${range} for ${version}.`};
}

export function releaseState() {
  const tag = git('describe', '--tags', '--abbrev=0').trim();
  const packages = new Map();
  const dirs = new Map();
  const reasons = new Map();

  for (const file of globSync(manifestPatterns(readManifest('.').workspaces))) {
    const dir = path.dirname(file);
    const manifest = readManifest(dir);
    packages.set(manifest.name, {manifest, file});
    dirs.set(dir.split(path.sep).join('/'), manifest.name);
  }

  const edges = [];
  for (const {manifest} of packages.values()) {
    const {name, dependencies, devDependencies, peerDependencies} = manifest;
    for (const [field, deps] of Object.entries({dependencies, devDependencies, peerDependencies})) {
      for (const [dependency, range] of Object.entries(deps ?? {})) {
        if (!packages.has(dependency)) continue;
        edges.push({name, field, dependency, range});
      }
    }
  }

  // The CLI must pin Vega even when the dependency entry itself is missing.
  if (!Object.hasOwn(packages.get('vega-cli').manifest.dependencies ?? {}, 'vega')) {
    edges.push({name: 'vega-cli', field: 'dependencies', dependency: 'vega'});
  }

  // Include pending release edits. Treat moves as a deletion and an addition
  // so a move between packages affects both owners.
  const files = git('diff', '--no-renames', '--name-only', '-z', tag, '--') +
    git('ls-files', '--others', '--exclude-standard', '-z');
  for (const file of files.split('\0').filter(Boolean)) {
    let dir = path.posix.dirname(file);
    while (dir !== '.' && !dirs.has(dir)) dir = path.posix.dirname(dir);
    const name = dirs.get(dir);
    if (name && !reasons.has(name) && !ignored(file.slice(dir.length + 1))) {
      reasons.set(name, `changed ${file}`);
    }
  }

  // Diffing against the empty tree lists every path matching the tagged
  // workspace globs, including packages that have since moved.
  const {workspaces = ['packages/*']} = JSON.parse(git('show', `${tag}:package.json`));
  const patterns = manifestPatterns(workspaces).map(pattern => ':(glob)' + pattern);
  const emptyTree = git('hash-object', '-t', 'tree', '--stdin').trim();
  const taggedFiles = patterns.length ? git('diff', '--name-only', '-z', emptyTree, tag, '--', ...patterns) : '';
  for (const file of taggedFiles.split('\0').filter(Boolean)) {
    const {name, version} = JSON.parse(git('show', `${tag}:${file}`));
    const pkg = packages.get(name);
    if (pkg) pkg.previous = version;
  }

  const dependents = new Map();
  for (const {name, dependency} of edges) {
    if (!dependents.has(dependency)) dependents.set(dependency, new Set());
    dependents.get(dependency).add(name);
  }
  function affectedPackages(extra = []) {
    const affected = new Map(reasons);
    for (const name of extra) affected.set(name, 'planned edit');
    // Map iteration visits newly added dependents and stops even for cycles.
    for (const name of affected.keys()) {
      for (const dependent of dependents.get(name) ?? []) {
        if (!affected.has(dependent)) affected.set(dependent, `depends on ${name}`);
      }
    }
    return affected;
  }

  // Reevaluate against the manifest versions each time: planning first finds
  // existing stale ranges, then assigns versions and updates their dependents.
  function* dependencyUpdates() {
    for (const edge of edges) {
      const decision = dependencyUpdate(edge, packages.get(edge.dependency).manifest.version);
      if (decision.error || decision.warning || decision.wanted !== edge.range) {
        yield {...edge, ...decision};
      }
    }
  }

  return {tag, packages, affectedPackages, dependencyUpdates};
}
