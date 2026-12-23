import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'vega';

for (const specPath of process.argv.slice(2)) {
  const name = basename(specPath, '.vg.json');
  const specOutput = `tests/spec/valid/${name}.ts`;
  const dataflowOutput = `tests/dataflow/${name}.ts`;
  const source = readFileSync(specPath, 'utf8').replace(/\n$/, '');

  process.stdout.write(`Creating ${specOutput}\n`);
  writeFileSync(
    specOutput,
    `import { Spec } from 'vega';\n\nexport const spec: Spec = ${source};\n`
  );

  process.stdout.write(`Creating ${dataflowOutput}\n`);
  writeFileSync(
    dataflowOutput,
    "import { Runtime } from 'vega';\n\nexport const dataflow: Runtime = "
  );
  const spec = await import(pathToFileURL(specPath).href, { with: { type: 'json' } });
  appendFileSync(dataflowOutput, JSON.stringify(parse(spec)) + ';\n');
}
