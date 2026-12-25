/* eslint-disable no-console */
import {parseArgs} from 'node:util';
import {markdownTable, releaseReport} from './release-report.js';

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
  if (report.errors.length) throw new Error(report.errors.join('\n'));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
