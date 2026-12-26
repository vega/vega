/* eslint-disable no-console */
import {execFileSync} from 'node:child_process';
import {markdownChangelog, releaseReport} from './report.js';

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
  console.log(markdownChangelog(report, mergedPulls(report.tag)));
}

try {
  draftChangelog();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
