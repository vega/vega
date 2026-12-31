#!/usr/bin/env node
/* eslint-disable no-console */

// Run a package.json script in each workspace package that has it, starting
// each package after its workspace dependencies finish.
//
//   node scripts/workspaces.js run build
//   node scripts/workspaces.js run build --scope vega --include-dependencies
//   node scripts/workspaces.js run test --ignore vega-typings
//
// Up to --concurrency packages run at once. The default is the number of CPUs.
// The script adds `[package] ` to the start of each output line. In GitHub
// Actions, it prints each package's output in one block when the package
// finishes instead. If the package succeeded, the block goes in a collapsed log
// group. With one package or --concurrency 1, output passes through unchanged.
//
// After a package fails, the script does not start any more packages. SIGINT,
// SIGTERM, and SIGHUP stop every running package.

import {spawn} from 'node:child_process';
import {availableParallelism, constants} from 'node:os';
import {StringDecoder} from 'node:string_decoder';
import {parseArgs} from 'node:util';
import {selectPackages, workspacePackages} from './workspace-graph.js';

const windows = process.platform === 'win32';

// Resolves to {ran: count, failed: names, notStarted: names}. If you abort
// `signal` with a signal name such as 'SIGTERM', runScript sends that signal to
// every running package.
export function runScript(script, packages, {
  concurrency = availableParallelism(),
  group = false,
  signal,
  stdout = process.stdout,
  stderr = process.stderr
} = {}) {
  const tasks = packages.filter(p => p.manifest.scripts?.[script]);
  const names = new Set(tasks.map(p => p.name));
  const pending = tasks.map(pkg => ({pkg, waitFor: new Set([...pkg.dependsOn].filter(name => names.has(name)))}));
  const output = concurrency > 1 && tasks.length > 1 ? (group ? 'group' : 'prefix') : 'inherit';
  const running = new Set();
  const children = new Set();
  const failed = [];
  const stop = () => {
    for (const child of children) kill(child, signal.reason);
  };
  signal?.addEventListener('abort', stop);

  return new Promise(resolve => {
    function next() {
      while (!failed.length && !signal?.aborted && running.size < concurrency) {
        const index = pending.findIndex(task => !task.waitFor.size);
        if (index < 0) break;
        const [{pkg}] = pending.splice(index, 1);
        const job = runOne(pkg, script, {output, children, stdout, stderr}).then(ok => {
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
        signal?.removeEventListener('abort', stop);
        resolve({ran: tasks.length - pending.length, failed, notStarted: pending.map(task => task.pkg.name)});
      }
    }
    next();
  });
}

function runOne(pkg, script, {output, children, stdout, stderr}) {
  const command = `npm run ${script}`;
  const label = output === 'inherit' ? '' : `[${pkg.name}] `;
  if (output === 'inherit') stdout.write(`\n> ${pkg.name}: ${command}\n`);
  return new Promise(resolve => {
    // On Windows, npm is a .cmd file that only a shell can run. On other
    // systems, each package runs in its own process group so that kill() can
    // stop every process in the group.
    const [file, args] = windows ? [command, []] : ['npm', ['run', script]];
    const child = spawn(file, args, {
      cwd: pkg.location,
      shell: windows,
      detached: !windows,
      // Tools turn off colors when they write to a pipe. Keep colors on, as
      // lerna did.
      env: {FORCE_COLOR: 'true', ...process.env},
      stdio: output === 'inherit' ? ['ignore', 'inherit', 'inherit'] : ['ignore', 'pipe', 'pipe']
    });
    children.add(child);

    let flush = () => {};
    if (output === 'prefix') {
      const ends = [prefixLines(child.stdout, stdout, label), prefixLines(child.stderr, stderr, label)];
      flush = () => {
        for (const end of ends) end();
      };
    } else if (output === 'group') {
      const chunks = [];
      child.stdout.on('data', chunk => chunks.push(chunk));
      child.stderr.on('data', chunk => chunks.push(chunk));
      // Put a successful package's output in a collapsed log group. Leave a
      // failed package's output expanded.
      flush = ok => {
        const text = Buffer.concat(chunks).toString();
        const body = text && !text.endsWith('\n') ? `${text}\n` : text;
        stdout.write(ok ? `::group::${pkg.name}: ${command}\n${body}::endgroup::\n` : `\n> ${pkg.name}: ${command}\n${body}`);
      };
    }

    let done = false; // `close` still fires after `error`.
    function finish(message) {
      if (done) return;
      done = true;
      children.delete(child);
      flush(!message);
      if (message) stderr.write(`✖ ${label}${message}\n`);
      resolve(!message);
    }
    child.on('error', err => finish(`${command} could not start: ${err.message}`));
    child.on('close', (code, signal) => {
      finish(code === 0 ? null : `${command} failed with ${code === null ? `signal ${signal}` : `exit code ${code}`}`);
    });
  });
}

// npm passes signals to the shell that runs the script. The shell does not pass
// them on to the processes it starts, so send the signal to the whole process
// group. Windows does not have process groups, but Ctrl+C already reaches every
// process in the console there.
function kill(child, signal) {
  try {
    if (windows) child.kill(signal);
    else process.kill(-child.pid, signal);
  } catch {
    // The process group already exited.
  }
}

// Write each line from `source` to `target` with a prefix as soon as it ends.
// The returned function writes out a final line that does not end in a newline.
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
    // Listen once so that a second Ctrl+C ends this process right away.
    const controller = new AbortController();
    for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(name, () => controller.abort(name));
    const {ran, failed, notStarted} = await runScript(script, packages, {
      concurrency,
      group: !!process.env.GITHUB_ACTIONS,
      signal: controller.signal
    });
    if (controller.signal.aborted) {
      console.error(`\n✖ Stopped by ${controller.signal.reason}.`);
      process.exitCode = 128 + constants.signals[controller.signal.reason];
    } else if (failed.length) {
      console.error(`\n✖ "${script}" failed in ${failed.join(', ')}.`);
      if (notStarted.length) console.error(`  Not started: ${notStarted.join(', ')}.`);
      process.exitCode = 1;
    } else {
      console.log(`\n✔ Ran "${script}" in ${ran} package${ran === 1 ? '' : 's'}.`);
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
