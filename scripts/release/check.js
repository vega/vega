/* eslint-disable no-console */
import {parseArgs} from 'node:util';
import {overrideWarning} from './overrides.js';
import {markdownTable, releaseReport} from './report.js';

try {
  const {values} = parseArgs({options: {markdown: {type: 'boolean'}, expected: {type: 'string'}}});
  const report = releaseReport(values.expected);
  if (values.markdown) {
    console.log(markdownTable(report));
  } else {
    console.log(`Affected packages since ${report.tag}:`);
    if (report.rows.length) console.table(report.rows);
    else console.log('None.');
  }
  // Warnings go to stderr so --markdown output stays pasteable and the check still passes.
  const warning = overrideWarning();
  if (warning) console.warn(`Warning: ${warning}`);
  if (report.errors.length) throw new Error(report.errors.join('\n'));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
