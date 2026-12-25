/* eslint-disable no-console */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import semver from 'semver';

// Run as an ESM consumer in the temporary project so both imports resolve
// through the published package's public exports.
const consumer = `
import assert from 'node:assert/strict';
import {parse, version, View} from 'vega';
import schema from 'vega/vega-schema.json' with {type: 'json'};

assert.equal(version, process.argv[1]);
assert.ok(schema.$schema && schema.definitions?.mark, 'Missing Vega mark schema');
const spec = {
  width: 20, height: 20,
  marks: [{type: 'text', encode: {enter: {text: {value: 'release-smoke'}}}}]
};
const view = new View(parse(spec), {renderer: 'none'});
try {
  assert.match(await view.toSVG(), /<text\\b[^>]*>release-smoke<\\/text>/);
} finally {
  view.finalize();
}
`;

function smokeTest(version) {
  if (process.argv.length !== 3 || !semver.valid(version) || !/^\d/.test(version)) {
    throw new Error('Usage: npm run release:smoke -- <exact published Vega version>');
  }

  const cwd = mkdtempSync(path.join(tmpdir(), 'vega-release-smoke-'));
  try {
    writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({private: true}));
    execFileSync('npm', ['install', '--no-audit', '--no-fund', `vega@${version}`], {cwd, stdio: 'inherit'});
    execFileSync(process.execPath, ['--input-type=module', '--eval', consumer, version], {cwd, stdio: 'inherit'});
    console.log(`vega@${version} rendered an SVG and loaded the published schema.`);
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

try {
  smokeTest(process.argv[2]);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
