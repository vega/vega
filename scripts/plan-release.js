/* eslint-disable no-console */
import {mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import semver from 'semver';
import {parseDocument} from 'yaml';
import {docsVersions, releaseState} from './release-state.js';

function writeEdits(edits) {
  // Stage complete files on the same filesystem. An interrupted rename loop
  // can be retried because the plan derives each bump from the tag.
  const stage = mkdtempSync('.release-plan-');
  try {
    const files = [...edits.keys()];
    for (const [i, file] of files.entries()) {
      writeFileSync(path.join(stage, String(i)), edits.get(file));
    }
    for (const [i, file] of files.entries()) renameSync(path.join(stage, String(i)), file);
  } finally {
    rmSync(stage, {recursive: true, force: true});
  }
}

function planRelease() {
  const {positionals, values} = parseArgs({
    allowPositionals: true,
    options: {bump: {type: 'string', multiple: true}, write: {type: 'boolean'}}
  });
  const [target] = positionals;
  if (positionals.length !== 1 || !semver.valid(target) || !/^\d/.test(target)) {
    throw new Error('Usage: npm run release:plan -- X.Y.Z [--bump package=minor|major] [--write]');
  }

  const {packages, dependencyUpdates, affectedPackages} = releaseState();
  if (!semver.gt(target, packages.get('vega').previous)) throw new Error('Choose a Vega version above the last release.');
  const versions = new Map([['vega', target], ['vega-schema', target]]);
  for (const bump of values.bump ?? []) {
    const [name, level] = bump.split('=');
    if (!packages.get(name)?.previous || !['minor', 'major'].includes(level)
        || bump !== `${name}=${level}` || versions.has(name)) {
      throw new Error(`Invalid or duplicate bump: ${bump}. Vega and vega-schema use the release version.`);
    }
    versions.set(name, semver.inc(packages.get(name).previous, level));
  }
  // A stale range also requires a release of its owner and all dependents.
  const seeds = new Set(versions.keys());
  for (const {name, wanted} of dependencyUpdates()) {
    if (wanted !== undefined) seeds.add(name);
  }

  const changes = [];
  const changed = new Set();
  function update(name, object, key, value, field) {
    if (object[key] === value) return;
    changes.push(`${name} ${field}: ${object[key] ?? '(missing)'} -> ${value}`);
    changed.add(name);
    object[key] = value;
  }
  for (const name of affectedPackages(seeds).keys()) {
    const {manifest: pkg, previous: baseline} = packages.get(name);
    const version = versions.get(name) ?? (baseline === pkg.version ? semver.inc(baseline, 'patch') : pkg.version);
    if (semver.lt(version, pkg.version) || (baseline && !semver.gt(version, baseline))) {
      throw new Error(`Review ${name}: proposed ${version}, current ${pkg.version}, last release ${baseline}.`);
    }
    update(name, pkg, 'version', version, 'version');
  }

  for (const {name, field, dependency, wanted, error, warning} of dependencyUpdates()) {
    if (error) throw new Error(error);
    if (warning) console.error(warning);
    if (wanted !== undefined) {
      const {manifest} = packages.get(name);
      manifest[field] ??= {};
      update(name, manifest[field], dependency, wanted, `${field}.${dependency}`);
    }
  }

  const docsFile = 'docs/_data/versions.yml';
  const docs = parseDocument(readFileSync(docsFile, 'utf8'));
  if (docs.errors.length) throw docs.errors[0];
  const edits = new Map();
  for (const name of changed) {
    const {file, manifest} = packages.get(name);
    edits.set(file, JSON.stringify(manifest, null, 2) + '\n');
  }
  for (const [key, value] of Object.entries(docsVersions(target))) {
    if (docs.get(key) === value) continue;
    changes.push(`${docsFile} ${key}: ${docs.get(key)} -> ${value}`);
    docs.set(key, value);
    edits.set(docsFile, docs.toString());
  }
  console.log(changes.join('\n') || 'Release versions are already up to date.');
  if (values.write && edits.size) writeEdits(edits);
}

try {
  planRelease();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
