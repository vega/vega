#!/usr/bin/env node
/* eslint-disable no-console */

// Publish every public package whose version is not yet on npm.
//
//   npm run release                      test, build, check, and publish
//   npm run release -- --dry-run         test, build, and check only
//   npm run release -- --tag v5-maintenance
//   node scripts/publish.js --check-pack (CI) check that packages with a
//                                        build step pack their build/ output
//
// Why not `lerna publish`: lerna only supports typed one-time codes for npm 2FA,
// and npm no longer allows new TOTP setups (passkeys / security keys only).
// `npm publish --auth-type=web` prints a link to approve in the browser instead,
// and works with every kind of npm 2FA.
//
// Before publishing anything, this script compares each package's tarball with
// the previous good release and stops if any file would go missing. That is the
// check that would have caught vega@6.4.1, which shipped without build/.

import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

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
      tag: {type: 'string', default: 'latest'},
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

// With no spec, lists what the package in `cwd` would publish. With a spec
// (name@version), lists the files in that published tarball without saving it.
function packedFiles(spec, cwd = tmpdir()) {
  const out = run('npm', ['pack', ...(spec ? [spec] : []), '--dry-run', '--json', '--ignore-scripts'], {cwd});
  return JSON.parse(out)[0].files.map(f => f.path).sort();
}

const hasBuildStep = pkg => !!pkg.manifest.scripts?.build;
const hasBuildOutput = files => files.some(f => f.startsWith('build/'));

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

function checkPack(pkg, files, baseline, baselineFiles) {
  const problems = [];
  if (hasBuildStep(pkg) && !hasBuildOutput(files)) {
    problems.push('has a build script but would pack no build/ files (check its .npmignore re-includes build/)');
  }
  if (baselineFiles && !allowMissing.has(pkg.name)) {
    const now = new Set(files);
    const missing = baselineFiles.filter(f => !now.has(f));
    if (missing.length) {
      problems.push(`would drop ${missing.length} file(s) that ${baseline} had: ${missing.join(', ')}`);
    }
  }
  return problems;
}

// CI mode: no network, no git. Expects packages with a build script to have
// already been built (e.g. by `npm run test:no-lint` or `npm run build`).
function checkPackCI() {
  let problems = 0;
  for (const pkg of publicPackages()) {
    if (!hasBuildStep(pkg)) continue;
    if (!existsSync(path.join(pkg.location, 'build'))) {
      console.error(`✖ ${pkg.name}: has a build script but no local build/ directory`);
      problems += 1;
      continue;
    }
    const issues = checkPack(pkg, packedFiles(null, pkg.location));
    for (const issue of issues) console.error(`✖ ${pkg.name}: ${issue}`);
    problems += issues.length;
    if (!issues.length) console.log(`✔ ${pkg.name}`);
  }
  if (problems) fail('Some packages would publish without their build output.');
}

async function release() {
  // 1. Preflight
  if (run('git', ['status', '--porcelain']).trim()) fail('Working tree is not clean.');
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
    // vega's postpublish (schema-deploy.sh) pushes the schema to a vega/schema clone next to this repo.
    if (!existsSync(path.resolve(root, '..', 'schema', 'vega'))) {
      fail('vega/schema must be cloned next to this repo (../schema) for vega\'s postpublish step.\n' +
        `  git clone git@github.com:vega/schema.git ${path.resolve(root, '..', 'schema')}`);
    }
  }

  // 2. Test and build (tests run before build because pretest builds use --config-test).
  if (!skipTests) {
    console.log('\nRunning tests (npm test)...');
    spawnOrFail('npm', ['test']);
  }
  if (!skipBuild) {
    console.log('\nBuilding (npm run build)...');
    spawnOrFail('npm', ['run', 'build']);
  }
  spawnOrFail('npm', ['run', 'license']);

  // 3. Check every tarball before publishing any of them.
  console.log('\nChecking package contents against the previous release...');
  let problems = 0;
  for (const p of pending) {
    const files = packedFiles(null, p.location);
    const baselineFiles = p.baseline ? packedFiles(`${p.name}@${p.baseline}`) : null;
    const issues = checkPack(p, files, p.baseline, baselineFiles);
    for (const issue of issues) console.error(`✖ ${p.name}@${p.version}: ${issue}`);
    if (!issues.length) console.log(`✔ ${p.name}@${p.version}: ${files.length} files`);
    problems += issues.length;
  }
  if (problems) {
    fail('Not publishing. Fix the package contents, or pass --allow-missing <pkg,...> if a file was removed on purpose.');
  }

  if (dryRun) {
    console.log('\n--dry-run: checks passed, nothing published.');
    return;
  }

  // 4. Publish, one package at a time, in dependency order.
  for (const p of pending) {
    if (run('git', ['rev-parse', 'HEAD']).trim() !== head) fail('HEAD moved during the release. Stopping.');
    console.log(`\nPublishing ${p.name}@${p.version} with dist-tag "${distTag}"...`);
    const result = spawnSync('npm', ['publish', '--auth-type=web', '--tag', distTag], {cwd: p.location, stdio: 'inherit'});
    if (result.status !== 0) {
      fail(`Publishing ${p.name}@${p.version} failed. Fix the problem and re-run; already-published packages are skipped.`);
    }
  }

  console.log('\nPublished:');
  for (const p of pending) console.log(`  ${p.name}@${p.version}`);
  console.log('\nNext: check `npm view <pkg> dist-tags`, install vega into a clean project and render a spec, ' +
    'and confirm the vega/schema commit if vega was published.');
}

function spawnOrFail(cmd, args) {
  const result = spawnSync(cmd, args, {cwd: root, stdio: 'inherit'});
  if (result.status !== 0) fail(`\`${cmd} ${args.join(' ')}\` failed.`);
}

if (checkPackOnly) {
  checkPackCI();
} else {
  await release();
}
