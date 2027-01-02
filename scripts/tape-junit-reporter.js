// Preload module that writes a JUnit XML report for a tape test run while
// leaving tape's normal TAP console output and exit code untouched.
//
// Usage (CI only):
//   TAPE_JUNIT_DIR=/abs/path NODE_OPTIONS="--import=/abs/path/scripts/tape-junit-reporter.js" npm test
//
// The module is a no-op unless TAPE_JUNIT_DIR is set and the current process is
// the tape CLI, so other Node processes that inherit NODE_OPTIONS are unaffected.
// One report is written per package, to <TAPE_JUNIT_DIR>/<package-name>.xml,
// with one <testsuite> per test file and one <testcase> per tape test.

import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const reportDir = process.env.TAPE_JUNIT_DIR;
const mainScript = process.argv[1] ? safeRealpath(process.argv[1]) : '';
const isTapeCli =
  path.basename(mainScript) === 'tape' &&
  path.basename(path.dirname(mainScript)) === 'bin';

if (reportDir && isTapeCli) {
  install();
}

function safeRealpath(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    return file;
  }
}

function install() {
  const cwd = process.cwd();
  const pkgName = readPackageName(cwd);
  const testDir = path.join(cwd, 'test') + path.sep;

  const cases = [];

  function track(test, parent, file) {
    const record = {
      name: parent ? `${parent.name} > ${test.name}` : test.name,
      file,
      skip: !!test._skip,
      todo: !!test._todo,
      failures: [],
      start: 0,
      end: 0,
      started: false,
      ended: false
    };
    cases.push(record);

    test.once('prerun', () => {
      record.started = true;
      record.start = Date.now();
    });
    test.on('test', sub => track(sub, record, file));
    test.on('result', res => {
      if (res && typeof res === 'object' && !res.ok && !res.todo) {
        record.failures.push(res);
      }
    });
    test.once('end', () => {
      record.ended = true;
      record.end = Date.now();
    });
  }

  // Register before tape does: tape's own exit handler calls process.exit(),
  // which prevents exit listeners registered after it from running.
  process.on('exit', () => {
    try {
      fs.mkdirSync(reportDir, {recursive: true});
      const outFile = path.join(reportDir, `${pkgName.replace(/[^\w.-]+/g, '_')}.xml`);
      fs.writeFileSync(outFile, toJUnit(pkgName, cases));
    } catch (err) {
      process.stderr.write(`tape-junit-reporter: failed to write report: ${err}\n`);
    }
  });

  // Load the same tape instance the CLI uses (bin/tape requires '../').
  const tape = createRequire(mainScript)('../');
  // Create the harness in "wait" mode, as the CLI does, so tests do not start
  // before all test files are imported. The CLI later calls tape.run().
  tape.wait();
  const harness = tape.getHarness();

  harness._results.on('_push', test => track(test, null, callerFile(testDir, cwd)));
}

function readPackageName(cwd) {
  try {
    return JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8')).name || path.basename(cwd);
  } catch {
    return path.basename(cwd);
  }
}

// Find the test file that registered a test by inspecting the call stack.
function callerFile(testDir, cwd) {
  const stack = new Error().stack || '';
  for (const line of stack.split('\n')) {
    const match = line.match(/(?:file:\/\/)?(\/[^\s():]+):\d+:\d+\)?\s*$/);
    if (match && match[1].startsWith(testDir)) {
      return path.relative(cwd, match[1]);
    }
  }
  return 'unknown';
}

function toJUnit(pkgName, cases) {
  const suites = new Map();
  for (const c of cases) {
    if (!suites.has(c.file)) suites.set(c.file, []);
    suites.get(c.file).push(c);
  }

  let total = 0;
  let totalFailures = 0;
  let totalSkipped = 0;
  let totalTime = 0;
  let body = '';

  for (const [file, list] of suites) {
    let failures = 0;
    let skipped = 0;
    let time = 0;
    let caseXml = '';

    for (const c of list) {
      const seconds = c.started && c.ended ? (c.end - c.start) / 1000 : 0;
      time += seconds;
      caseXml += `    <testcase name="${esc(c.name)}" classname="${esc(`${pkgName}.${file}`)}" file="${esc(file)}" time="${seconds.toFixed(3)}"`;

      if (c.skip || c.todo) {
        skipped++;
        caseXml += `>\n      <skipped${c.todo ? ' message="todo"' : ''}/>\n    </testcase>\n`;
      } else if (c.failures.length || (c.started && !c.ended)) {
        failures++;
        const details = c.failures.length
          ? c.failures.map(formatFailure).join('\n\n')
          : 'Test did not finish (process exited before the test ended).';
        const message = c.failures.length ? c.failures[0].name || c.failures[0].operator : 'Test did not finish';
        caseXml += `>\n      <failure message="${esc(message)}" type="${esc(c.failures[0]?.operator || 'incomplete')}">${esc(details)}</failure>\n    </testcase>\n`;
      } else {
        caseXml += '/>\n';
      }
    }

    total += list.length;
    totalFailures += failures;
    totalSkipped += skipped;
    totalTime += time;
    body +=
      `  <testsuite name="${esc(`${pkgName}/${file}`)}" tests="${list.length}" failures="${failures}" errors="0" skipped="${skipped}" time="${time.toFixed(3)}">\n` +
      caseXml +
      '  </testsuite>\n';
  }

  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    `<testsuites name="${esc(pkgName)}" tests="${total}" failures="${totalFailures}" errors="0" skipped="${totalSkipped}" time="${totalTime.toFixed(3)}">\n` +
    body +
    '</testsuites>\n'
  );
}

function formatFailure(res) {
  const lines = [`${res.name || 'assertion failed'} (${res.operator})`];
  if ('expected' in res) lines.push(`expected: ${inspect(res.expected)}`);
  if ('actual' in res) lines.push(`actual:   ${inspect(res.actual)}`);
  if (res.at) lines.push(`at: ${res.at}`);
  const stack = res.error?.stack || (res.actual instanceof Error ? res.actual.stack : null);
  if (stack) lines.push(stack);
  return lines.join('\n');
}

function inspect(value) {
  try {
    return typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function esc(value) {
  return String(value)
    // Strip characters that are not allowed in XML 1.0.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
