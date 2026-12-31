import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import semver from 'semver';
import {docsVersions, releaseState} from './state.js';

function escapeCell(cell) {
  // Keep file paths in one table cell.
  return cell.replace(/[\\|`*_~[\]<>&@]/g, c => `&#${c.charCodeAt(0)};`)
    .replace(/[\r\n]+/g, ' ');
}

function markdownRow(cells, codeFirst = false) {
  const escaped = cells.map((cell, index) => {
    const value = escapeCell(cell);
    return codeFirst && index === 0 ? `\`${value}\`` : value;
  });
  return `| ${escaped.join(' | ')} |`;
}

function renderTable(tag, rows) {
  return [
    markdownRow(['Package', 'Previous version', 'New version', 'Why']),
    '| --- | --- | --- | --- |',
    ...rows.map(row => markdownRow([row.package, row[tag], row.current, row.reason], true))
  ].join('\n');
}

export function releaseReport(expected) {
  const {tag, packages, directPackages, dependencyUpdates, affectedPackages} = releaseState();
  const errors = [];
  for (const {name, field, dependency, range, wanted, error} of dependencyUpdates()) {
    if (error) errors.push(error);
    else if (wanted !== undefined) {
      errors.push(`${name} ${field}.${dependency}: expected ${wanted} (found ${range ?? '(missing)'}).`);
    }
  }

  const rows = [];
  const version = packages.get('vega').manifest.version;
  const affected = affectedPackages();
  if (expected !== undefined) {
    if (!semver.valid(expected) || !/^\d/.test(expected)) throw new Error(`Invalid release version: ${expected}`);
    if (version !== expected) errors.push(`Expected vega ${expected} (found ${version}).`);
    // Check Vega even on an empty release branch.
    if (!affected.has('vega')) affected.set('vega', 'Release');
  }
  for (const name of [...affected.keys()].sort()) {
    const {manifest, previous} = packages.get(name);
    rows.push({
      package: name,
      [tag]: previous ?? '(new)',
      current: manifest.version,
      direct: name === 'vega' || directPackages.has(name),
      reason: affected.get(name)
    });
    if (previous && !semver.gt(manifest.version, previous)) {
      errors.push(`${name} ${manifest.version} must exceed ${previous} from ${tag}.`);
    }
  }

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
  const direct = rows.filter(row => row.direct !== false);
  const tracking = rows.filter(row => row.direct === false);
  const blocks = [];
  if (direct.length) {
    const heading = tracking.length ? '### Direct changes\n\n' : '';
    blocks.push(`${heading}${renderTable(tag, direct)}`);
  }
  if (tracking.length) {
    const label = tracking.length === 1 ? '1 package' : `${tracking.length} packages`;
    blocks.push(
      `<details>\n<summary>Dependency and release-tracking bumps (${label})</summary>\n\n`
        + `${renderTable(tag, tracking)}\n\n</details>`
    );
  }
  return blocks.join('\n\n');
}

export function markdownChangelog(report, pulls) {
  const sections = {Features: [], Fixes: [], Maintenance: []};
  const authors = new Set();
  for (const {number, title, login, type} of pulls) {
    const kind = /^(feat|fix)(?:\([^)]*\))?!?:/.exec(title)?.[1];
    const section = kind === 'feat' ? 'Features' : kind === 'fix' ? 'Fixes' : 'Maintenance';
    const author = type === 'User' && login ? `@${login}` : '';
    if (author) authors.add(author);
    const summary = title.replace(/[\r\n]+/g, ' ').replace(/[<>&@]/g, c => `&#${c.charCodeAt(0)};`);
    sections[section].push(`- ${summary} (#${number})${author ? ` (${author})` : ''}`);
  }

  const blocks = ['## Highlights\n\n<!-- Summarize the user-facing changes. -->'];
  for (const [name, entries] of Object.entries(sections)) {
    if (entries.length) blocks.push(`## ${name}\n\n${entries.join('\n')}`);
  }
  if (authors.size) {
    const entries = [...authors].sort((a, b) => a.localeCompare(b)).map(author => `- ${author}`);
    blocks.push(`## Authors: ${authors.size}\n\n${entries.join('\n')}`);
  }
  blocks.push(
    `## Package versions\n\n${markdownTable(report)}`,
    '---\n\nVega is an open-source project supported by our community and sponsors. '
      + 'If your team relies on Vega, consider '
      + '[supporting ongoing maintenance and development](https://vega.github.io/sponsor/).'
  );
  return blocks.join('\n\n');
}
