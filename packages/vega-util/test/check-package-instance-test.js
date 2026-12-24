import tape from 'tape';
import {checkPackageInstance} from '../build/index.js';

tape('checkPackageInstance reports distinct instances once per package', async t => {
  const warnings = [];
  const token = {};
  const warn = console.warn; // eslint-disable-line no-console
  try {
    console.warn = message => warnings.push(message); // eslint-disable-line no-console
    checkPackageInstance('example', '1', token);
    checkPackageInstance('example', '1', token);
    await Promise.resolve();
    t.deepEqual(warnings, []);

    checkPackageInstance('example', '2', {});
    await Promise.resolve();
    t.equal(warnings.length, 1);
    t.ok(warnings[0].includes('example (1, 2)'));

    checkPackageInstance('example', '2', {});
    await Promise.resolve();
    t.equal(warnings.length, 1);
  } finally {
    console.warn = warn; // eslint-disable-line no-console
  }
  t.end();
});
