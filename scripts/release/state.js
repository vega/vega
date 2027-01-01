import {execFileSync} from 'node:child_process';
import {globSync} from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import semver from 'semver';
import {readManifest} from '../read-manifest.js';

const dependencyFields = ['dependencies', 'devDependencies', 'peerDependencies'];

function stripGeneratedManifestFields(manifest, packages) {
  const copy = structuredClone(manifest);
  delete copy.version;
  for (const field of dependencyFields) {
    if (!copy[field]) continue;
    for (const dep of Object.keys(copy[field])) {
      if (packages.has(dep)) delete copy[field][dep];
    }
    if (!Object.keys(copy[field]).length) delete copy[field];
  }
  return copy;
}

function internalDependencies(manifest, packages) {
  const deps = {};
  for (const field of dependencyFields) {
    for (const [dep, range] of Object.entries(manifest[field] ?? {})) {
      if (packages.has(dep)) deps[`${field}.${dep}`] = range;
    }
  }
  return deps;
}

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

// Leave complex ranges for manual review.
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

  // Restore a missing CLI pin.
  if (!Object.hasOwn(packages.get('vega-cli').manifest.dependencies ?? {}, 'vega')) {
    edges.push({name: 'vega-cli', field: 'dependencies', dependency: 'vega'});
  }

  // Match tagged packages by name in case they moved.
  const {workspaces = ['packages/*']} = JSON.parse(git('show', `${tag}:package.json`));
  const patterns = manifestPatterns(workspaces).map(pattern => ':(glob)' + pattern);
  const emptyTree = git('hash-object', '-t', 'tree', '--stdin').trim();
  const taggedFiles = patterns.length ? git('diff', '--name-only', '-z', emptyTree, tag, '--', ...patterns) : '';
  for (const file of taggedFiles.split('\0').filter(Boolean)) {
    const previousManifest = JSON.parse(git('show', `${tag}:${file}`));
    const pkg = packages.get(previousManifest.name);
    if (pkg) {
      pkg.previous = previousManifest.version;
      pkg.previousManifest = previousManifest;
    }
  }

  // Count a moved file against both packages.
  const sourceReasons = new Map();
  const manifestChanged = new Set();
  const directPackages = new Set();
  const files = git('diff', '--no-renames', '--name-only', '-z', tag, '--') +
    git('ls-files', '--others', '--exclude-standard', '-z');
  for (const file of files.split('\0').filter(Boolean)) {
    let dir = path.posix.dirname(file);
    while (dir !== '.' && !dirs.has(dir)) dir = path.posix.dirname(dir);
    const name = dirs.get(dir);
    if (!name) continue;
    const relative = file.slice(dir.length + 1);
    if (ignored(relative)) continue;
    if (relative === 'package.json') manifestChanged.add(name);
    else if (!sourceReasons.has(name)) sourceReasons.set(name, `changed ${file}`);
  }

  for (const [name, pkg] of packages) {
    if (sourceReasons.has(name)) {
      reasons.set(name, sourceReasons.get(name));
      directPackages.add(name);
    } else if (manifestChanged.has(name)) {
      const directManifest = !pkg.previousManifest || !isDeepStrictEqual(
        stripGeneratedManifestFields(pkg.previousManifest, packages),
        stripGeneratedManifestFields(pkg.manifest, packages)
      );
      if (directManifest) {
        reasons.set(name, `changed ${pkg.file}`);
        directPackages.add(name);
      } else if (name === 'vega') {
        reasons.set(name, 'Release');
        directPackages.add(name);
      } else if (name === 'vega-schema') {
        reasons.set(name, 'Tracks Vega');
      } else if (name === 'vega-cli') {
        reasons.set(name, 'Exact Vega pin');
      } else if (!isDeepStrictEqual(
        internalDependencies(pkg.previousManifest, packages),
        internalDependencies(pkg.manifest, packages)
      )) {
        reasons.set(name, 'Dependency updates');
      } else {
        reasons.set(name, `changed ${pkg.file}`);
        directPackages.add(name);
      }
    }
  }

  const dependents = new Map();
  for (const {name, dependency} of edges) {
    if (!dependents.has(dependency)) dependents.set(dependency, new Set());
    dependents.get(dependency).add(name);
  }
  function affectedPackages(extra = []) {
    const affected = new Map(reasons);
    for (const name of extra) affected.set(name, 'planned edit');
    // Map iteration also visits dependents added during the loop.
    for (const name of affected.keys()) {
      for (const dependent of dependents.get(name) ?? []) {
        if (!affected.has(dependent)) affected.set(dependent, `depends on ${name}`);
      }
    }
    return affected;
  }

  // The planner checks ranges before and after bumping versions.
  function* dependencyUpdates() {
    for (const edge of edges) {
      const decision = dependencyUpdate(edge, packages.get(edge.dependency).manifest.version);
      if (decision.error || decision.warning || decision.wanted !== edge.range) {
        yield {...edge, ...decision};
      }
    }
  }

  return {tag, packages, directPackages, affectedPackages, dependencyUpdates};
}
