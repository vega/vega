import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {gzipSync} from 'node:zlib';
import {measure} from './bundle-size.js';

const buildDir = 'packages/vega/build';
const vegaFile = `${buildDir}/vega.min.js`;
const coreFile = `${buildDir}/vega-core.min.js`;
const vega = Buffer.from('function vega(){return "vega"}\n');
const core = Buffer.from('export const core = true;\n');

function createBuild(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-bundle-size-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  mkdirSync(path.join(cwd, buildDir), {recursive: true});
  writeFileSync(path.join(cwd, vegaFile), vega);
  writeFileSync(path.join(cwd, coreFile), core);
  return cwd;
}

const vegaGzip = gzipSync(vega, {level: 9}).length;
const coreGzip = gzipSync(core, {level: 9}).length;
const measures = {
  'bundle.vega.gzip_size': vegaGzip,
  'bundle.vega.min_size': vega.length,
  'bundle.vega_core.gzip_size': coreGzip,
  'bundle.vega_core.min_size': core.length
};
const summaryRows = summary => summary.split('\n').filter(line => line.startsWith('| `'));
const currentRows = [
  `| \`${vegaFile}\` | ${vega.length} B | ${vegaGzip} B |`,
  `| \`${coreFile}\` | ${core.length} B | ${coreGzip} B |`
];

test('measure writes Datadog measures and a summary', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const measuresFile = path.join(cwd, 'measures.json');
  measure({root: cwd, measuresFile, summaryFile});
  assert.deepEqual(JSON.parse(readFileSync(measuresFile, 'utf8')), measures);
  assert.deepEqual(summaryRows(readFileSync(summaryFile, 'utf8')), currentRows);
});

test('measure charts and drafts a comment for changes of at least 1 KiB', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  const commentFile = path.join(cwd, 'comment.md');
  const largerVega = Buffer.alloc(2048, 32);
  const largerVegaGzip = gzipSync(largerVega, {level: 9}).length;
  writeFileSync(path.join(cwd, vegaFile), largerVega);
  writeFileSync(baselineFile, JSON.stringify({
    ...measures,
    'bundle.vega.min_size': 1024,
    'bundle.vega.gzip_size': largerVegaGzip + 1023,
    'bundle.vega_core.gzip_size': coreGzip + 2048
  }));

  measure({root: cwd, summaryFile, baselineFile, commentFile});
  const [visible, comment, folded] = readFileSync(summaryFile, 'utf8').split('<details>');
  assert.match(visible, /```mermaid\n/);
  assert.match(visible, /x-axis \["vega minified \(\+1,024 B\)","vega-core min \+ gzip \(-2,048 B\)"\]/);
  assert.match(visible, /y-axis "Absolute change \(bytes\)" 0 --> 2048/);
  assert.match(visible, /bar \[1024,2048\]/);
  const highlightedRows = [
    `| \`${vegaFile}\` | Minified | 1,024 B | 2,048 B | +1,024 B |`,
    `| \`${coreFile}\` | Min + gzip | ${(coreGzip + 2048).toLocaleString('en-US')} B | ${coreGzip} B | -2,048 B |`
  ];
  assert.deepEqual(summaryRows(visible), highlightedRows);
  assert.match(comment, /<summary>Suggested PR comment<\/summary>/);
  const [, draft] = comment.match(/```markdown\n([\s\S]+?)\n```/);
  assert.match(draft, /Changes of at least 1 KiB from the PR base/);
  assert.deepEqual(summaryRows(draft), highlightedRows);
  assert.equal(readFileSync(commentFile, 'utf8'), draft + '\n');
  assert.match(folded, /<summary>Changes under 1 KiB<\/summary>/);
  assert.deepEqual(summaryRows(folded), [
    `| \`${vegaFile}\` | Min + gzip | ${(largerVegaGzip + 1023).toLocaleString('en-US')} B | ${largerVegaGzip} B | -1,023 B |`,
    `| \`${coreFile}\` | Minified | ${core.length} B | ${core.length} B | 0 B |`
  ]);
});

test('measure folds all comparisons and skips the chart when changes are small', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  const commentFile = path.join(cwd, 'comment.md');
  writeFileSync(baselineFile, JSON.stringify({
    ...measures,
    'bundle.vega.min_size': vega.length - 4,
    'bundle.vega_core.gzip_size': coreGzip + 3
  }));

  measure({root: cwd, summaryFile, baselineFile, commentFile});
  assert.equal(readFileSync(commentFile, 'utf8'), '');
  const summary = readFileSync(summaryFile, 'utf8');
  const [visible, folded] = summary.split('<details>');
  assert.doesNotMatch(summary, /Suggested PR comment/);
  assert.match(visible, /No bundle size changes of at least 1 KiB/);
  assert.doesNotMatch(visible, /```mermaid/);
  assert.deepEqual(summaryRows(visible), []);
  assert.deepEqual(summaryRows(folded), [
    `| \`${vegaFile}\` | Minified | ${vega.length - 4} B | ${vega.length} B | +4 B |`,
    `| \`${vegaFile}\` | Min + gzip | ${vegaGzip} B | ${vegaGzip} B | 0 B |`,
    `| \`${coreFile}\` | Minified | ${core.length} B | ${core.length} B | 0 B |`,
    `| \`${coreFile}\` | Min + gzip | ${coreGzip + 3} B | ${coreGzip} B | -3 B |`
  ]);
});

test('measure reports current sizes when the baseline is missing or invalid', t => {
  const cwd = createBuild(t);
  const summaryFile = path.join(cwd, 'summary.md');
  const baselineFile = path.join(cwd, 'baseline.json');
  const commentFile = path.join(cwd, 'comment.md');

  for (const data of [undefined, '{', '{}', JSON.stringify({...measures, 'bundle.vega.min_size': -1})]) {
    if (data !== undefined) writeFileSync(baselineFile, data);
    writeFileSync(commentFile, 'Prior draft');
    measure({root: cwd, summaryFile, baselineFile, commentFile});
    assert.equal(readFileSync(commentFile, 'utf8'), '');
    const summary = readFileSync(summaryFile, 'utf8');
    assert.match(summary, /No bundle size baseline available/);
    assert.doesNotMatch(summary, /```mermaid|<details>/);
    assert.deepEqual(summaryRows(summary), currentRows);
    rmSync(summaryFile);
  }
});
