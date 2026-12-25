import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import semver from 'semver';
import {docsVersions, releaseState} from './release-state.js';

function markdownRow(cells) {
  // Keep paths with Markdown punctuation or embedded newlines in a single cell.
  const escaped = cells.map(cell => cell.replace(/[\\|`*_~[\]<>&@]/g, c => `&#${c.charCodeAt(0)};`)
    .replace(/[\r\n]+/g, ' '));
  return `| ${escaped.join(' | ')} |`;
}

export function releaseReport(expected) {
  const {tag, packages, dependencyUpdates, affectedPackages} = releaseState();
  const errors = [];
  for (const {name, field, dependency, range, wanted, error} of dependencyUpdates()) {
    if (error) errors.push(error);
    else if (wanted !== undefined) {
      errors.push(`${name} ${field}.${dependency}: expected ${wanted} (found ${range ?? '(missing)'}).`);
    }
  }

  const rows = [];
  const affected = affectedPackages();
  if (expected !== undefined) {
    if (!semver.valid(expected) || !/^\d/.test(expected)) throw new Error(`Invalid release version: ${expected}`);
    const {manifest} = packages.get('vega');
    if (manifest.version !== expected) errors.push(`Expected vega ${expected} (found ${manifest.version}).`);
    // A release branch must advance Vega even if no workspace files changed.
    if (!affected.has('vega')) affected.set('vega', 'release target');
  }
  for (const name of [...affected.keys()].sort()) {
    const {manifest, previous} = packages.get(name);
    rows.push({package: name, [tag]: previous ?? '(new)', current: manifest.version, reason: affected.get(name)});
    if (previous && !semver.gt(manifest.version, previous)) {
      errors.push(`${name} ${manifest.version} must exceed ${previous} from ${tag}.`);
    }
  }

  const version = packages.get('vega').manifest.version;
  const schemaVersion = packages.get('vega-schema').manifest.version;
  if (schemaVersion !== version) errors.push(`vega-schema must match vega ${version} (found ${schemaVersion}).`);
  const docs = parse(readFileSync('docs/_data/versions.yml', 'utf8'));
  for (const [key, value] of Object.entries(docsVersions(version))) {
    if (docs[key] !== value) errors.push(`docs/_data/versions.yml: expected ${key} ${value} (found ${docs[key]}).`);
  }
  return {tag, rows, errors};
}

export function markdownTable({tag, rows}) {
  if (!rows.length) return `No affected packages since ${tag}.`;
  return [
    markdownRow(['Package', `Version at ${tag}`, 'Current version', 'Reason']),
    '| --- | --- | --- | --- |',
    ...rows.map(row => markdownRow([row.package, row[tag], row.current, row.reason]))
  ].join('\n');
}
