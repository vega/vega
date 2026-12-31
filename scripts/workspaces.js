#!/usr/bin/env node
/* eslint-disable no-console */

// Run a package.json script in workspace packages, in dependency order.
//
//   node scripts/workspaces.js run build
//   node scripts/workspaces.js run build --scope vega --include-dependencies
//   node scripts/workspaces.js run test --ignore vega-typings
//
// A package starts only after the workspace packages it depends on (directly or
// through other workspace packages; see workspace-graph.js) have finished.
// Packages without the script are skipped.
//
// Independent packages run in parallel (--concurrency, default: available CPUs).
// Their output streams live, with a `[package] ` prefix on each line. With
// --concurrency 1 or a single package, output is passed through unchanged.
// After a failure, no new packages start.

import {spawn} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {StringDecoder} from 'node:string_decoder';
import {parseArgs} from 'node:util';
import {selectPackages, workspacePackages} from './workspace-graph.js';

// Run `script` in each of `packages` that has it. Resolves to {ran, failed,
// skipped}, where `skipped` lists the packages not started after a failure.
export function runScript(script, packages, {
  concurrency = availableParallelism(),
  stdout = process.stdout,
  stderr = process.stderr
} = {}) {
  const tasks = packages.filter(p => p.manifest.scripts?.[script]);
  const names = new Set(tasks.map(p => p.name));
  const pending = tasks.map(pkg => ({pkg, waitFor: new Set([...pkg.dependsOn].filter(name => names.has(name)))}));
  const prefix = concurrency > 1 && tasks.length > 1;
  const running = new Set();
  const failed = [];

  return new Promise(resolve => {
    function next() {
      while (!failed.length && running.size < concurrency) {
        const index = pending.findIndex(task => !task.waitFor.size);
        if (index < 0) break;
        const [{pkg}] = pending.splice(index, 1);
        const job = runOne(pkg, script, {prefix, stdout, stderr}).then(ok => {
          running.delete(job);
          if (ok) {
            for (const task of pending) task.waitFor.delete(pkg.name);
          } else {
            failed.push(pkg.name);
          }
          next();
        });
        running.add(job);
      }
      if (!running.size) {
        resolve({ran: tasks.length - pending.length, failed, skipped: pending.map(task => task.pkg.name)});
      }
    }
    next();
  });
}

function runOne(pkg, script, {prefix, stdout, stderr}) {
  const command = `npm run ${script}`;
  const label = prefix ? `[${pkg.name}] ` : '';
  if (!prefix) stdout.write(`\n> ${pkg.name}: ${command}\n`);
  return new Promise(resolve => {
    const child = spawn('npm', ['run', script], {
      cwd: pkg.location,
      stdio: prefix ? ['ignore', 'pipe', 'pipe'] : 'inherit'
    });
    const flush = prefix ? [prefixLines(child.stdout, stdout, label), prefixLines(child.stderr, stderr, label)] : [];
    let done = false;
    function finish(message) {
      if (done) return;
      done = true;
      for (const end of flush) end();
      if (message) stderr.write(`✖ ${label}${message}\n`);
      resolve(!message);
    }
    child.on('error', err => finish(`${command} could not start: ${err.message}`));
    child.on('close', (code, signal) => {
      finish(code === 0 ? null : `${command} failed with ${code === null ? `signal ${signal}` : `exit code ${code}`}`);
    });
  });
}

// Write each line from `source` to `target` as soon as it is complete, with a
// prefix. Returns a function that writes any final line without a newline.
function prefixLines(source, target, prefix) {
  const decoder = new StringDecoder('utf8');
  let partial = '';
  source.on('data', chunk => {
    const lines = (partial + decoder.write(chunk)).split('\n');
    partial = lines.pop();
    if (lines.length) target.write(lines.map(line => `${prefix}${line}\n`).join(''));
  });
  return () => {
    const rest = partial + decoder.end();
    partial = '';
    if (rest) target.write(`${prefix}${rest}\n`);
  };
}

const usage = 'Usage: node scripts/workspaces.js run <script> [--scope <package>]... [--ignore <package>]... ' +
  '[--include-dependencies] [--concurrency <n>]';

if (process.argv[1] === import.meta.filename) {
  try {
    const {values, positionals} = parseArgs({
      allowPositionals: true,
      options: {
        scope: {type: 'string', multiple: true, default: []},
        ignore: {type: 'string', multiple: true, default: []},
        'include-dependencies': {type: 'boolean', default: false},
        concurrency: {type: 'string'}
      }
    });
    const [command, script, ...extra] = positionals;
    if (command !== 'run' || !script || extra.length) throw new Error(usage);
    const concurrency = values.concurrency === undefined ? undefined : Number(values.concurrency);
    if (concurrency !== undefined && !(Number.isInteger(concurrency) && concurrency > 0)) {
      throw new Error('--concurrency must be a positive integer.');
    }

    const packages = selectPackages(workspacePackages(), {
      scope: values.scope,
      ignore: values.ignore,
      includeDependencies: values['include-dependencies']
    });
    const {ran, failed, skipped} = await runScript(script, packages, {concurrency});
    if (failed.length) {
      console.error(`\n✖ "${script}" failed in ${failed.join(', ')}.`);
      if (skipped.length) console.error(`  Not started: ${skipped.join(', ')}.`);
      process.exitCode = 1;
    } else {
      console.log(`\n✔ Ran "${script}" in ${ran} package${ran === 1 ? '' : 's'}.`);
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
