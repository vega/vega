import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import {releaseState} from './release-state.js';

function markdownRow(cells) {
  // Keep paths with Markdown punctuation or embedded newlines in a single cell.
  const escaped = cells.map(cell => cell.replace(/[\\|`*_~[\]<>&@]/g, c => `&#${c.charCodeAt(0)};`)
    .replace(/[\r\n]+/g, ' '));
  return `| ${escaped.join(' | ')} |`;
}

export function releaseReport() {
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
  for (const name of [...affected.keys()].sort()) {
    const {manifest, previous} = packages.get(name);
    rows.push({package: name, [tag]: previous ?? '(new)', current: manifest.version, reason: affected.get(name)});
    if (previous === manifest.version) errors.push(`${name} still has version ${previous} from ${tag}`);
  }

  const version = packages.get('vega').manifest.version;
  const schemaVersion = packages.get('vega-schema').manifest.version;
  if (schemaVersion !== version) errors.push(`vega-schema must match vega ${version} (found ${schemaVersion}).`);
  const latest = parse(readFileSync('docs/_data/versions.yml', 'utf8')).vega__latest;
  if (latest !== version) errors.push(`docs/_data/versions.yml: expected vega__latest ${version} (found ${latest}).`);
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
