#!/usr/bin/env node
/* eslint-disable no-console */

// Publish every public package whose version is not yet on npm.
//
//   npm run release                      build, check, and publish
//   npm run release -- --dry-run         build and check only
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

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const argv = process.argv.slice(2);
const flag = name => argv.includes(name);
const option = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const dryRun = flag('--dry-run');
const checkPackOnly = flag('--check-pack');
const skipBuild = flag('--skip-build');
const distTag = option('--tag', 'latest');
const allowMissing = new Set(option('--allow-missing', '').split(',').filter(Boolean));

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

// Compare plain x.y.z versions; prereleases are never used as a baseline.
function compare(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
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

// CI mode: no network, no git. Only checks packages that have local build output.
function checkPackCI() {
  let problems = 0;
  for (const pkg of publicPackages()) {
    if (!hasBuildStep(pkg)) continue;
    if (!existsSync(path.join(pkg.location, 'build'))) {
      console.log(`- ${pkg.name}: no local build/ yet, skipped`);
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

  try {
    console.log(`npm user: ${run('npm', ['whoami']).trim()}`);
  } catch {
    fail('Not logged in to npm. Run `npm login` first.');
  }

  const registry = run('npm', ['config', 'get', 'registry']).trim().replace(/\/?$/, '/');
  const pkgs = publicPackages();
  const pending = [];
  for (const pkg of pkgs) {
    const doc = await packument(pkg.name, registry);
    if (doc?.versions?.[pkg.version]) continue;
    pending.push({...pkg, baseline: baselineVersion(doc, pkg.version)});
  }

  if (!pending.length) {
    console.log('Every public package version is already on npm. Nothing to publish.');
    return;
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

  // 2. Build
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
