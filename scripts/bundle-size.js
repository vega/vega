/* eslint-disable no-console */
// Measure the published vega browser bundles and compare two measurements.
// Run from the repository root after building vega:
//
//   npm run size [-- --out sizes.json]       Measure minified + gzipped sizes.
//   npm run size -- compare base.json head.json
//                                            Fail if a bundle grows more than the budget.
//
// measure options:
//   --out <file>            Write the sizes as JSON.
//   --measures-file <file>  Write the sizes as Datadog CI measures (bytes).
//   --summary               Add a size table to the GitHub Actions job summary.
//   --allow-missing         Record missing bundles instead of failing (for older commits).
// compare options:
//   --allow-growth          Report growth above the budget as a warning instead of failing.
import {appendFileSync, readFileSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {parseArgs} from 'node:util';

// The browser bundles published by the vega package (see packages/vega/package.json).
const bundles = [
  {name: 'vega', file: 'packages/vega/build/vega.min.js'},
  {name: 'vega_core', file: 'packages/vega/build/vega-core.min.js'}
];

// Largest growth in minified + gzipped size that one pull request may add to a bundle.
const maxGrowthPercent = 0.5;

// Maintainers add this pull request label to accept growth above the budget.
// Keep it in sync with .github/workflows/bundle-size.yml.
const approvalLabel = 'bundle-size-approved';

const buildCommand = 'npx lerna run build --scope vega --include-dependencies';
const format = bytes => `${bytes.toLocaleString('en-US')} B`;
const signed = (value, text) => (value > 0 ? '+' : '') + text;
const change = (bytes, percent) => `${signed(bytes, format(bytes))} (${signed(percent, percent.toFixed(2))}%)`;

function readJSON(file, what) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`Cannot read the ${what} from ${file}: ${err.message}`, {cause: err});
  }
}

// Escape data for a GitHub Actions workflow command.
const escapeData = text => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

function annotate(level, title, message) {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.log(`::${level} title=${title}::${escapeData(message)}`);
  }
}

function summarize(lines) {
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  }
}

function measure(options) {
  const sizes = {};
  for (const {name, file} of bundles) {
    let contents;
    try {
      contents = readFileSync(file);
    } catch (err) {
      if (options['allow-missing'] && err.code === 'ENOENT') {
        console.log(`${file}: missing`);
        sizes[name] = null;
        continue;
      }
      throw new Error(`Cannot read ${file} (${err.code}). Build it first with '${buildCommand}'.`, {cause: err});
    }
    // Level 9 matches common bundle size tools such as gzip-size and Bundlephobia.
    const size = {file, min: contents.length, gzip: gzipSync(contents, {level: 9}).length};
    console.log(`${file}: ${format(size.gzip)} min + gzip, ${format(size.min)} minified`);
    sizes[name] = size;
  }

  if (options.out) {
    writeFileSync(options.out, JSON.stringify(sizes, null, 2) + '\n');
  }
  if (options['measures-file']) {
    // Datadog measure names: bundle.<name>.gzip_size and bundle.<name>.min_size.
    const measures = Object.fromEntries(Object.entries(sizes).filter(([, size]) => size).flatMap(([name, {gzip, min}]) => [
      [`bundle.${name}.gzip_size`, gzip],
      [`bundle.${name}.min_size`, min]
    ]));
    writeFileSync(options['measures-file'], JSON.stringify(measures, null, 2) + '\n');
  }
  if (options.summary) {
    summarize([
      '### Bundle size',
      '',
      '| Bundle | Minified | Min + gzip |',
      '| --- | ---: | ---: |',
      ...Object.values(sizes).filter(Boolean).map(s => `| \`${s.file}\` | ${format(s.min)} | ${format(s.gzip)} |`)
    ]);
  }
}

function compare(baseFile, headFile, options) {
  const base = readJSON(baseFile, 'base bundle sizes');
  const head = readJSON(headFile, 'pull request bundle sizes');
  const allowGrowth = !!options['allow-growth'];
  const rows = [];
  let over = 0;

  for (const {name, file} of bundles) {
    const after = head[name];
    if (!after) throw new Error(`The pull request bundle sizes have no entry for ${file}.`);
    const before = base[name];
    if (!before) {
      console.log(`${file}: ${format(after.gzip)} min + gzip, new bundle`);
      rows.push(`| \`${file}\` | none | ${format(after.gzip)} | new | ✅ |`);
      continue;
    }

    const bytes = after.gzip - before.gzip;
    const percent = 100 * bytes / before.gzip;
    const limit = Math.floor(before.gzip * (100 + maxGrowthPercent) / 100);
    const exceeded = after.gzip > limit;
    console.log(`${file}: ${format(before.gzip)} -> ${format(after.gzip)} min + gzip, ${change(bytes, percent)}`);
    rows.push(`| \`${file}\` | ${format(before.gzip)} | ${format(after.gzip)} | ${change(bytes, percent)} | ` +
      `${exceeded ? (allowGrowth ? '⚠️ approved' : '❌') : '✅'} |`);
    if (!exceeded) continue;

    over += 1;
    const message = `${file} grows by ${change(bytes, percent)} minified + gzipped, ` +
      `more than the ${maxGrowthPercent}% budget for one pull request (${format(limit)}).`;
    if (allowGrowth) {
      console.log(`${message} Allowed by the '${approvalLabel}' label.`);
      annotate('warning', 'Bundle size growth approved', `${message} Allowed by the '${approvalLabel}' label.`);
    } else {
      const advice = `Reduce the size, or if the growth is intended, a maintainer can add the '${approvalLabel}' label to the pull request.`;
      console.error(`${message} ${advice}`);
      annotate('error', 'Bundle size budget exceeded', `${message} ${advice}`);
    }
  }

  summarize([
    '### Bundle size',
    '',
    'Minified + gzipped size of the published browser bundles, compared with the base commit. ' +
      `One pull request may grow each bundle by up to ${maxGrowthPercent}%.` +
      (over ? (allowGrowth ? ` Growth above the budget is allowed by the \`${approvalLabel}\` label.`
        : ` To accept growth above the budget, add the \`${approvalLabel}\` label.`) : ''),
    '',
    '| Bundle | Base | This pull request | Change | Status |',
    '| --- | ---: | ---: | ---: | :---: |',
    ...rows
  ]);

  if (over && !allowGrowth) process.exitCode = 1;
}

try {
  const {values, positionals} = parseArgs({
    allowPositionals: true,
    options: {
      out: {type: 'string'},
      'measures-file': {type: 'string'},
      summary: {type: 'boolean'},
      'allow-missing': {type: 'boolean'},
      'allow-growth': {type: 'boolean'}
    }
  });
  const [command = 'measure', ...files] = positionals;
  if (command === 'measure' && files.length === 0) {
    measure(values);
  } else if (command === 'compare' && files.length === 2) {
    compare(files[0], files[1], values);
  } else {
    throw new Error('Usage: bundle-size.js [measure] [options] | compare <base.json> <head.json> [--allow-growth]');
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
