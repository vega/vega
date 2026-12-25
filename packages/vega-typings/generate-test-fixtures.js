// Generate TypeScript fixtures for valid Vega specs and their dataflows in one Node process.
// Pass --spec-only to skip the dataflow fixtures, which need a built copy of Vega.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const specOnly = args.includes('--spec-only');
const specFilePaths = args.filter(arg => arg !== '--spec-only');
const parse = specOnly ? null : (await import('vega')).parse;

for (const specFilePath of specFilePaths) {
  const fixtureName = basename(specFilePath, '.vg.json');
  const specFixturePath = `tests/spec/valid/${fixtureName}.ts`;
  const specText = readFileSync(specFilePath, 'utf8').replace(/\n$/, '');

  process.stdout.write(`Creating ${specFixturePath}\n`);
  writeFileSync(
    specFixturePath,
    `import { Spec } from 'vega';\n\nexport const spec: Spec = ${specText};\n`
  );

  if (specOnly) continue;

  const dataflowFixturePath = `tests/dataflow/${fixtureName}.ts`;
  process.stdout.write(`Creating ${dataflowFixturePath}\n`);
  writeFileSync(
    dataflowFixturePath,
    "import { Runtime } from 'vega';\n\nexport const dataflow: Runtime = "
  );
  const specModule = await import(pathToFileURL(specFilePath).href, { with: { type: 'json' } });
  appendFileSync(dataflowFixturePath, JSON.stringify(parse(specModule)) + ';\n');
}
