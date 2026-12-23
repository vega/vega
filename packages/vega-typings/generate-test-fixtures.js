// Generate TypeScript fixtures for valid Vega specs and their dataflows in one Node process.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'vega';

for (const specFilePath of process.argv.slice(2)) {
  const fixtureName = basename(specFilePath, '.vg.json');
  const specFixturePath = `tests/spec/valid/${fixtureName}.ts`;
  const dataflowFixturePath = `tests/dataflow/${fixtureName}.ts`;
  const specText = readFileSync(specFilePath, 'utf8').replace(/\n$/, '');

  process.stdout.write(`Creating ${specFixturePath}\n`);
  writeFileSync(
    specFixturePath,
    `import { Spec } from 'vega';\n\nexport const spec: Spec = ${specText};\n`
  );

  process.stdout.write(`Creating ${dataflowFixturePath}\n`);
  writeFileSync(
    dataflowFixturePath,
    "import { Runtime } from 'vega';\n\nexport const dataflow: Runtime = "
  );
  const specModule = await import(pathToFileURL(specFilePath).href, { with: { type: 'json' } });
  appendFileSync(dataflowFixturePath, JSON.stringify(parse(specModule)) + ';\n');
}
