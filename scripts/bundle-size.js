/* eslint-disable no-console */
// Measure the minified + gzipped size of the published vega browser bundles.
// Run from the repository root after building vega:
//
//   npm run size [-- options]
//
// Options:
//   --measures-file <file>  Write the sizes as Datadog CI measures (bytes).
//   --summary               Add a size table to the GitHub Actions job summary.
import {appendFileSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {parseArgs} from 'node:util';

// The browser bundles published by the vega package (see packages/vega/package.json).
const bundles = [
  {name: 'vega', file: 'packages/vega/build/vega.min.js'},
  {name: 'vega_core', file: 'packages/vega/build/vega-core.min.js'}
];

const buildCommand = 'npx lerna run build --scope vega --include-dependencies';
const format = bytes => `${bytes.toLocaleString('en-US')} B`;

export function measure({root = '.', measuresFile, summaryFile} = {}) {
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

  if (measuresFile) {
    // Datadog measure names: bundle.<name>.gzip_size and bundle.<name>.min_size.
    const measures = Object.fromEntries(Object.entries(sizes).flatMap(([name, {gzip, min}]) => [
      [`bundle.${name}.gzip_size`, gzip],
      [`bundle.${name}.min_size`, min]
    ]));
    writeFileSync(measuresFile, JSON.stringify(measures, null, 2) + '\n');
  }
  if (summaryFile) {
    appendFileSync(summaryFile, [
      '### Bundle size',
      '',
      '| Bundle | Minified | Min + gzip |',
      '| --- | ---: | ---: |',
      ...Object.values(sizes).map(s => `| \`${s.file}\` | ${format(s.min)} | ${format(s.gzip)} |`)
    ].join('\n') + '\n');
  }
}

if (process.argv[1] === import.meta.filename) {
  try {
    const {values} = parseArgs({
      options: {
        'measures-file': {type: 'string'},
        summary: {type: 'boolean'}
      }
    });
    measure({
      measuresFile: values['measures-file'],
      summaryFile: values.summary && process.env.GITHUB_STEP_SUMMARY
    });
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
