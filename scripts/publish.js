#!/usr/bin/env node
/* eslint-disable no-console */

// Publish every public package whose version is not yet on npm.
//
//   npm run release                      test, build, check, and publish
//   npm run release -- --dry-run         test, build, and check only
//   npm run release -- --tag v5-maintenance
//   node scripts/publish.js --check-pack (CI) check public entry points
//
// Why not `lerna publish`: lerna only supports typed one-time codes for npm 2FA,
// and npm no longer allows new TOTP setups (passkeys / security keys only).
// `npm publish --auth-type=web` prints a link to approve in the browser instead,
// and works with every kind of npm 2FA.
//
// Before publishing anything, this script compares each package's tarball with
// the previous good release and stops if any file would go missing.

import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {missingEntryPoints} from './package-entry-points.js';
import {checkTypingsArchive} from './check-typings-archive.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let args;
try {
  args = parseArgs({
    strict: true,
    options: {
      'dry-run': {type: 'boolean', default: false},
      'check-pack': {type: 'boolean', default: false},
      'skip-build': {type: 'boolean', default: false},
      'skip-tests': {type: 'boolean', default: false},
      tag: {type: 'string'},
      'allow-missing': {type: 'string', default: ''}
    }
  }).values;
} catch (err) {
  fail(err.message);
}

const dryRun = args['dry-run'];
const checkPackOnly = args['check-pack'];
const skipBuild = args['skip-build'];
const skipTests = args['skip-tests'];
const distTag = args.tag;
const allowMissing = new Set(args['allow-missing'].split(',').filter(Boolean));

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts});
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

function publicPackages() {
  const list = JSON.parse(run('npx', ['lerna', 'list', '--toposort', '--json']));
  return list.filter(p => !p.private).map(p => ({...p, manifest: readManifest(p.location)}));
}

function readManifest(dir) {
  return JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
}

// A destination creates the archive to upload. Without one, only list files.
function pack(cwd, spec, destination) {
  const out = run('npm', [
    'pack', ...(spec ? [spec] : []), '--json', '--ignore-scripts',
    ...(destination ? ['--pack-destination', destination] : ['--dry-run'])
  ], {cwd});
  const [archive] = JSON.parse(out);
  return {
    name: archive.name,
    version: archive.version,
    filename: destination && path.join(destination, archive.filename),
    files: archive.files.map(f => f.path).sort()
  };
}

// Compare core x.y.z version parts; prereleases are never used as a baseline,
// and a prerelease target (e.g. 6.5.0-alpha.0) still compares against releases below 6.5.0.
function compare(a, b) {
  const pa = a.split('-')[0].split('.').map(Number);
  const pb = b.split('-')[0].split('.').map(Number);
  for (let i = 0; i < 3; ++i) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

async function packument(name, registry) {
  const res = await fetch(new URL(encodeURIComponent(name).replace('%40', '@'), registry), {
    headers: {accept: 'application/json'}
  });
  if (res.status === 404) return null;
  if (!res.ok) fail(`Could not fetch ${name} from ${registry}: HTTP ${res.status}`);
  return res.json();
}

// The highest published, non-deprecated, non-prerelease version below `version`.
function baselineVersion(doc, version) {
  return Object.entries(doc?.versions ?? {})
    .filter(([v, meta]) => /^\d+\.\d+\.\d+$/.test(v) && !meta.deprecated && compare(v, version) < 0)
    .map(([v]) => v)
    .sort(compare)
    .pop();
}

function checkPack(pkg, archive, baselineFiles) {
  const files = new Set(archive.files);
  const problems = missingEntryPoints(pkg.manifest, files);
  if (baselineFiles) {
    const missing = baselineFiles.filter(f => !files.has(f));
    if (missing.length) {
      problems.push(`would drop ${missing.length} file(s) that ${pkg.baseline} had: ${missing.join(', ')}`);
    }
  }
  if (!problems.length && pkg.name === 'vega-typings') {
    problems.push(...checkTypingsArchive(archive.filename, pkg, root));
  }
  return problems;
}

// CI mode checks locally built packages without release credentials.
function checkPackCI() {
  let problems = 0;
  const staging = mkdtempSync(path.join(tmpdir(), 'vega-pack-check-'));
  try {
    for (const pkg of publicPackages()) {
      const destination = pkg.name === 'vega-typings' ? staging : undefined;
      const issues = checkPack(pkg, pack(pkg.location, null, destination));
      for (const issue of issues) console.error(`✖ ${pkg.name}: ${issue}`);
      problems += issues.length;
      if (!issues.length) console.log(`✔ ${pkg.name}`);
    }
  } finally {
    rmSync(staging, {recursive: true, force: true});
  }
  if (problems) fail('Some packages failed their tarball checks.');
}

async function release() {
  // 1. Preflight
  // `npm publish --auth-type=web` hides the approval URL and fails with EOTP
  // when it is not attached to a terminal (e.g. when piped through `tee`).
  if (!dryRun && !(process.stdin.isTTY && process.stdout.isTTY)) {
    fail(
      'Publishing needs an interactive terminal so npm can show the browser approval link.\n' +
      '  Do not pipe or redirect the output (e.g. `| tee publish.log`). To keep a log, run:\n' +
      '    script -q /tmp/vega-publish.log npm run release        (macOS)\n' +
      '    script -q -c "npm run release" /tmp/vega-publish.log  (Linux)'
    );
  }
  const dirty = run('git', ['status', '--porcelain']).trimEnd();
  if (dirty) fail(`Working tree is not clean:\n${dirty}`);
  const head = run('git', ['rev-parse', 'HEAD']).trim();

  let npmUser;
  try {
    npmUser = run('npm', ['whoami']).trim();
    console.log(`npm user: ${npmUser}`);
  } catch {
    fail('Not logged in to npm. Run `npm login` first.');
  }

  const registry = run('npm', ['config', 'get', 'registry']).trim().replace(/\/?$/, '/');
  const pkgs = publicPackages();
  const pending = [];
  for (const pkg of pkgs) {
    const doc = await packument(pkg.name, registry);
    if (doc?.versions?.[pkg.version]) continue;
    pending.push({...pkg, baseline: baselineVersion(doc, pkg.version), maintainers: doc?.maintainers?.map(m => m.name) ?? null});
  }

  if (!pending.length) {
    console.log('Every public package version is already on npm. Nothing to publish.');
    return;
  }

  if (!distTag?.trim()) {
    const prereleases = pending.filter(p => p.version.split('+', 1)[0].includes('-'));
    if (prereleases.length) {
      const versions = prereleases.map(p => `${p.name}@${p.version}`).join(', ');
      fail(`Prereleases require an explicit dist-tag. Pass --tag <dist-tag> (for example, --tag next). Pending prereleases: ${versions}`);
    }
  }

  // An npm 403 partway through would leave the release half-published, so
  // check maintainer rights for every pending package before building
  // anything. Packages not yet on npm (maintainers === null) are created by
  // this publish and need no check.
  const forbidden = pending.filter(p => p.maintainers !== null && !p.maintainers.includes(npmUser));
  if (forbidden.length) {
    const list = forbidden.map(p => `${p.name} (owners: ${p.maintainers.join(', ')})`).join('\n  ');
    fail(`You are not a maintainer of every pending package:\n  ${list}\n` +
      `Ask an owner to run: npm owner add ${npmUser} <package>`);
  }

  console.log('\nTo publish (dependency order):');
  for (const p of pending) console.log(`  ${p.name}@${p.version}  (previous: ${p.baseline ?? 'none'})`);

  const vega = pending.find(p => p.name === 'vega');
  if (vega) {
    const tags = run('git', ['tag', '--points-at', head]).split('\n');
    if (!tags.includes(`v${vega.version}`)) {
      fail(`HEAD is not tagged v${vega.version}. Tag the release commit first: git tag v${vega.version} ${head}`);
    }
  }

  const staging = mkdtempSync(path.join(tmpdir(), 'vega-release-'));
  try {
    // pretest can overwrite build/ with test bundles. Stage existing release
    // output before running tests if the production build was skipped.
    if (!skipBuild) {
      testRelease();
      console.log('\nBuilding (npm run build)...');
      spawnOrFail('npm', ['run', 'build']);
    }
    spawnOrFail('npm', ['run', 'license']);
    const archives = stageArchives(pending, staging);
    if (skipBuild && !skipTests) {
      try {
        testRelease();
      } finally {
        console.log('\nTests may have replaced production bundles. Run npm run build before the next release attempt with --skip-build.');
      }
    }
    if (dryRun) {
      console.log('\n--dry-run: checks passed, nothing published.');
      return;
    }
    publishArchives(archives, head);
  } finally {
    rmSync(staging, {recursive: true, force: true});
  }
}

function testRelease() {
  if (skipTests) return;
  console.log('\nRunning tests (npm test)...');
  spawnOrFail('npm', ['test']);
}

function stageArchives(pending, staging) {
  console.log('\nChecking package contents against the previous release...');
  let problems = 0;
  const archives = pending.map((p, index) => {
    // Separate destinations avoid collisions between scoped and unscoped
    // package names that npm maps to the same filename.
    const destination = path.join(staging, String(index));
    mkdirSync(destination);
    const archive = pack(p.location, null, destination);
    if (archive.name !== p.name || archive.version !== p.version) {
      throw new Error(`Expected ${p.name}@${p.version}, packed ${archive.name}@${archive.version}.`);
    }
    const baselineFiles = p.baseline && !allowMissing.has(p.name)
      ? pack(root, `${p.name}@${p.baseline}`).files
      : null;
    const issues = checkPack(p, archive, baselineFiles);
    for (const issue of issues) console.error(`✖ ${p.name}@${p.version}: ${issue}`);
    if (!issues.length) console.log(`✔ ${p.name}@${p.version}: ${archive.files.length} files`);
    problems += issues.length;
    return archive;
  });
  if (problems) {
    throw new Error('Fix the package contents. For intentional removals outside public entry points, use --allow-missing <pkg,...>.');
  }

  return archives;
}

function publishArchives(archives, head) {
  // Let npm enforce its default tag policy unless a maintainer selects a tag.
  const tagArgs = distTag === undefined ? [] : ['--tag', distTag];
  for (const {name, version, filename} of archives) {
    if (run('git', ['rev-parse', 'HEAD']).trim() !== head) throw new Error('HEAD moved during the release. Stopping.');
    const tag = distTag === undefined ? '' : ` with dist-tag "${distTag}"`;
    console.log(`\nPublishing ${name}@${version}${tag}...`);
    const result = spawnSync('npm', ['publish', filename, '--ignore-scripts', '--auth-type=web', ...tagArgs], {
      cwd: root, stdio: 'inherit'
    });
    if (result.status !== 0) {
      throw new Error(`Publishing ${name}@${version} failed. Fix the problem and re-run; already-published packages are skipped.`);
    }
  }

  console.log('\nPublished:');
  for (const {name, version} of archives) console.log(`  ${name}@${version}`);
  const vega = archives.find(p => p.name === 'vega');
  if (vega) console.log(`\nDeploy the schema from npm: npm run release:schema -- ${vega.version}`);
}

function spawnOrFail(cmd, args) {
  const result = spawnSync(cmd, args, {cwd: root, stdio: 'inherit'});
  if (result.status !== 0) throw new Error(`\`${cmd} ${args.join(' ')}\` failed.`);
}

if (checkPackOnly) {
  checkPackCI();
} else {
  try {
    await release();
  } catch (err) {
    fail(err.message);
  }
}
