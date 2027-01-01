/* eslint-disable no-console */
// Usage: npm run size -- [--summary] [--measures-file <path>] [--baseline-file <path>] [--comment-file <path>]
import {appendFileSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {parseArgs} from 'node:util';

const bundles = [
  {name: 'vega', file: 'packages/vega/build/vega.min.js'},
  {name: 'vega_core', file: 'packages/vega/build/vega-core.min.js'}
];

const buildCommand = 'npx lerna run build --scope vega --include-dependencies';
const format = bytes => `${bytes.toLocaleString('en-US')} B`;
const formatDelta = delta => `${delta > 0 ? '+' : ''}${format(delta)}`;
const highlightBytes = 1024;
const highlightSize = `${highlightBytes / 1024} KiB`;

function readBaseline(file, measurements) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    if (measurements.every(({key}) => Number.isSafeInteger(data?.[key]) && data[key] >= 0)) {
      return data;
    }
  } catch {
    // A missing, unreadable or invalid artifact leaves only the current sizes.
  }
}

function comparisonTable(changes) {
  return [
    '| Bundle | Measurement | PR base | Current | Delta |',
    '| --- | --- | ---: | ---: | ---: |',
    ...changes.map(({file, metric, base, bytes, delta}) =>
      `| \`${file}\` | ${metric} | ${format(base)} | ${format(bytes)} | ${formatDelta(delta)} |`
    )
  ];
}

function comparisonSummary(measurements, baseline) {
  const changes = measurements.map(measurement => {
    const base = baseline[measurement.key];
    return {...measurement, base, delta: measurement.bytes - base};
  });
  const highlighted = changes.filter(({delta}) => Math.abs(delta) >= highlightBytes);
  const remaining = changes.filter(({delta}) => Math.abs(delta) < highlightBytes);
  const summary = [];
  let comment = '';

  if (highlighted.length) {
    // Mermaid bars start at the axis minimum. Use magnitudes and label the direction.
    const labels = highlighted.map(({file, metric, delta}) =>
      `${basename(file, '.min.js')} ${metric.toLowerCase()} (${formatDelta(delta)})`
    );
    const magnitudes = highlighted.map(({delta}) => Math.abs(delta));
    const table = comparisonTable(highlighted);
    const description = `Changes of at least ${highlightSize} from the PR base`;
    comment = ['### Bundle size changes', '', `${description}.`, '', ...table].join('\n') + '\n';
    summary.push(
      description,
      '',
      '```mermaid',
      '---',
      'config:',
      '  xyChart:',
      '    width: 850',
      `    height: ${120 + 22 * highlighted.length}`,
      '---',
      'xychart-beta horizontal',
      '    title "Bundle size changes vs PR base"',
      `    x-axis ${JSON.stringify(labels)}`,
      `    y-axis "Absolute change (bytes)" 0 --> ${Math.max(...magnitudes)}`,
      `    bar ${JSON.stringify(magnitudes)}`,
      '```',
      '',
      ...table,
      '',
      '<details>',
      '<summary>Suggested PR comment</summary>',
      '',
      '```markdown',
      comment.trimEnd(),
      '```',
      '',
      '</details>'
    );
  } else {
    summary.push(`No measurement reached the ${highlightSize} PR comment cutoff.`, '', ...comparisonTable(remaining));
  }

  if (highlighted.length && remaining.length) {
    summary.push(
      '',
      '<details>',
      `<summary>Changes under ${highlightSize}</summary>`,
      '',
      ...comparisonTable(remaining),
      '',
      '</details>'
    );
  }
  return {summary, comment};
}

export function measure({root = '.', measuresFile, summaryFile, baselineFile, commentFile} = {}) {
  const sizes = {};
  for (const {name, file} of bundles) {
    let contents;
    try {
      contents = readFileSync(join(root, file));
    } catch (err) {
      throw new Error(`Cannot read ${file} (${err.code}). Build it first with '${buildCommand}'.`, {cause: err});
    }
    // Level 9 matches common bundle size tools such as gzip-size and Bundlephobia.
    const size = {file, min: contents.length, gzip: gzipSync(contents, {level: 9}).length};
    console.log(`${file}: ${format(size.gzip)} min + gzip, ${format(size.min)} minified`);
    sizes[name] = size;
  }

  const measurements = Object.entries(sizes).flatMap(([name, size]) => [
    {metric: 'Minified', key: `bundle.${name}.min_size`, bytes: size.min, file: size.file},
    {metric: 'Min + gzip', key: `bundle.${name}.gzip_size`, bytes: size.gzip, file: size.file}
  ]);

  if (measuresFile) {
    const measures = Object.fromEntries(measurements.map(({key, bytes}) => [key, bytes]));
    writeFileSync(measuresFile, JSON.stringify(measures, null, 2) + '\n');
  }
  if (!summaryFile && !commentFile) return;
  const baseline = baselineFile && readBaseline(baselineFile, measurements);
  const comparison = baseline && comparisonSummary(measurements, baseline);
  if (commentFile) writeFileSync(commentFile, comparison?.comment || '');

  if (summaryFile) {
    const summary = ['### Bundle size', ''];
    if (comparison) {
      summary.push(...comparison.summary);
    } else {
      if (baselineFile) {
        summary.push('No bundle size baseline available for the PR base commit. CI will skip the comparison and PR comment.', '');
      }
      summary.push(
        '| Bundle | Minified | Min + gzip |',
        '| --- | ---: | ---: |',
        ...Object.values(sizes).map(s => `| \`${s.file}\` | ${format(s.min)} | ${format(s.gzip)} |`)
      );
    }
    appendFileSync(summaryFile, summary.join('\n') + '\n');
  }
}

if (process.argv[1] === import.meta.filename) {
  try {
    const {values} = parseArgs({
      options: {
        'baseline-file': {type: 'string'},
        'comment-file': {type: 'string'},
        'measures-file': {type: 'string'},
        summary: {type: 'boolean'}
      }
    });
    measure({
      baselineFile: values['baseline-file'],
      commentFile: values['comment-file'],
      measuresFile: values['measures-file'],
      summaryFile: values.summary && process.env.GITHUB_STEP_SUMMARY
    });
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
