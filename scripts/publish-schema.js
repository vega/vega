import {execFileSync} from 'node:child_process';
import {mkdtempSync, readlinkSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const schemaRepository = 'git@github.com:vega/schema.git';
const stableVersion = /^\d+\.\d+\.\d+$/;

function readSchema(archive, directory) {
  const filename = path.join(directory, archive.filename);
  const read = member => execFileSync('tar', ['-xOzf', filename, `package/${member}`], {encoding: 'utf8'});
  const {exports} = JSON.parse(read('package.json'));
  // Older published Vega versions shipped the schema before exporting it.
  const schemaExport = Object.hasOwn(exports ?? {}, './vega-schema.json')
    ? exports['./vega-schema.json']
    : './build/vega-schema.json';
  const target = typeof schemaExport === 'string' ? schemaExport : schemaExport?.default;
  const member = typeof target === 'string' && target.startsWith('./') ? target.slice(2) : '';
  if (member.split('/').some(part => !part || part === '.' || part === '..') ||
      !archive.files.some(file => file.path === member)) {
    throw new Error(`vega@${archive.version} does not ship a file for its ./vega-schema.json export.`);
  }
  const schema = read(member);
  JSON.parse(schema);
  return schema;
}

function deploySchema(version) {
  if (process.argv.length !== 3 || !/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/.test(version)) {
    throw new Error('Usage: npm run release:schema -- <published Vega version>');
  }

  const scratch = mkdtempSync(path.join(tmpdir(), 'vega-schema-release-'));
  try {
    // Use the published bytes so a retry works independently of the build and
    // can resume after npm has already accepted the package.
    const [archive] = JSON.parse(execFileSync('npm', [
      'pack', `vega@${version}`, '--json', '--ignore-scripts', '--prefer-online', '--pack-destination', scratch
    ], {encoding: 'utf8'}));
    if (archive.name !== 'vega' || archive.version !== version) {
      throw new Error(`Expected vega@${version}, received ${archive.name}@${archive.version}.`);
    }
    const schema = readSchema(archive, scratch);

    // Start from the remote branch on each attempt. A failed push leaves no
    // local commit to reconcile, and a concurrent push causes a safe retry.
    const checkout = path.join(scratch, 'schema');
    execFileSync('git', ['clone', '--depth', '1', '--branch', 'master', schemaRepository, checkout], {stdio: 'inherit'});
    const cwd = path.join(checkout, 'vega');
    const filename = `v${version}.json`;
    const target = path.join(cwd, filename);
    rmSync(target, {force: true});
    writeFileSync(target, schema);
    const updated = [filename];

    if (stableVersion.test(version)) {
      const [major, minor] = version.split('.');
      for (const alias of [`v${major}.json`, `v${major}.${minor}.json`]) {
        if (updateAlias(cwd, alias, filename, version)) updated.push(alias);
      }
    }

    execFileSync('git', ['add', '--', ...updated], {cwd, stdio: 'inherit'});
    if (execFileSync('git', ['diff', '--cached', '--name-only'], {cwd, encoding: 'utf8'}).trim()) {
      execFileSync('git', ['commit', '-m', `Add Vega ${version}`], {cwd, stdio: 'inherit'});
      execFileSync('git', ['push', 'origin', 'HEAD:master'], {cwd, stdio: 'inherit'});
    }
  } finally {
    rmSync(scratch, {recursive: true, force: true});
  }
}

function updateAlias(cwd, alias, filename, version) {
  const link = path.join(cwd, alias);
  try {
    const current = readlinkSync(link).slice(1, -5);
    if (stableVersion.test(current) && current.localeCompare(version, 'en', {numeric: true}) >= 0) {
      return false;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  rmSync(link, {force: true});
  symlinkSync(filename, link);
  return true;
}

try {
  deploySchema(process.argv[2]);
} catch (err) {
  process.stderr.write(`${err.message}\n`);
  process.exitCode = 1;
}
