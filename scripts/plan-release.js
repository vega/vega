/* eslint-disable no-console */
import {mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import semver from 'semver';
import {parseDocument} from 'yaml';
import {docsVersions, releaseState} from './release-state.js';

function writeEdits(edits) {
  // Finish all writes before replacing any files.
  const stage = mkdtempSync('.release-plan-');
  try {
    const staged = [];
    for (const [file, contents] of edits) {
      const temp = path.join(stage, String(staged.length));
      writeFileSync(temp, contents);
      staged.push([file, temp]);
    }
    for (const [file, temp] of staged) renameSync(temp, file);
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
    const previous = packages.get(name)?.previous;
    if (!previous || !['minor', 'major'].includes(level)
        || bump !== `${name}=${level}` || versions.has(name)) {
      throw new Error(`Invalid or duplicate bump: ${bump}. Vega and vega-schema use the release version.`);
    }
    versions.set(name, semver.inc(previous, level));
  }

  // Packages with stale ranges also need a release.
  const planned = new Set(versions.keys());
  for (const {name, wanted} of dependencyUpdates()) {
    if (wanted !== undefined) planned.add(name);
  }

  const changes = [];
  const changedPackages = new Set();
  function update(name, object, key, value, field = key) {
    if (object[key] === value) return;
    changes.push(`${name} ${field}: ${object[key] ?? '(missing)'} -> ${value}`);
    changedPackages.add(name);
    object[key] = value;
  }
  for (const name of affectedPackages(planned).keys()) {
    const {manifest, previous} = packages.get(name);
    const current = manifest.version;
    const version = versions.get(name) ?? (previous === current ? semver.inc(previous, 'patch') : current);
    if (semver.lt(version, current) || (previous && !semver.gt(version, previous))) {
      throw new Error(`${name}: proposed ${version}, current ${current}, last release ${previous}.`);
    }
    update(name, manifest, 'version', version);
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
  for (const name of changedPackages) {
    const {file, manifest} = packages.get(name);
    edits.set(file, JSON.stringify(manifest, null, 2) + '\n');
  }
  for (const [key, value] of Object.entries(docsVersions(target))) {
    const current = docs.get(key);
    if (current === value) continue;
    changes.push(`${docsFile} ${key}: ${current} -> ${value}`);
    docs.set(key, value);
    edits.set(docsFile, docs.toString());
  }
  console.log(changes.join('\n') || 'Versions are up to date.');
  if (values.write && edits.size) writeEdits(edits);
}

try {
  planRelease();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
