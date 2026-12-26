/* eslint-disable no-console */
import {execFileSync} from 'node:child_process';
import {markdownTable, releaseReport} from './report.js';

function git(...args) {
  return execFileSync('git', args, {encoding: 'utf8'}).trim();
}

function mergedPulls(tag) {
  const commits = new Set(git('rev-list', `${tag}..HEAD`).split('\n'));
  const tagTime = Number(git('log', '-1', '--format=%ct', tag)) * 1000;
  const pulls = new Map();
  for (let page = 1; ; ++page) {
    const batch = JSON.parse(execFileSync('gh', [
      'api', `repos/vega/vega/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${page}`,
      '--jq', 'map({number, title, merged_at, merge_commit_sha, updated_at, login: .user.login, type: .user.type})'
    ], {encoding: 'utf8'}));
    for (const pr of batch) {
      if (pr.merged_at && commits.has(pr.merge_commit_sha)) pulls.set(pr.number, pr);
    }
    if (batch.length < 100 || Date.parse(batch.at(-1).updated_at) < tagTime) break;
  }
  return [...pulls.values()].sort((a, b) => a.number - b.number);
}

function draftChangelog() {
  const report = releaseReport();
  if (report.errors.length) throw new Error(report.errors.join('\n'));
  const sections = {Features: [], Fixes: [], Maintenance: []};
  const authors = new Set();
  for (const {number, title, login, type} of mergedPulls(report.tag)) {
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
  console.log(blocks.join('\n\n'));
}

try {
  draftChangelog();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
