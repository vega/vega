import tape from 'tape';
import {setImmediate} from 'node:timers/promises';
import {registerPackageInstance} from '../build/index.js';

tape('registerPackageInstance reports distinct instances once per package', async t => {
  const warnings = [];
  const warn = console.warn; // eslint-disable-line no-console
  try {
    console.warn = (...args) => warnings.push(args); // eslint-disable-line no-console
    registerPackageInstance('example', '1');
    await setImmediate();
    t.deepEqual(warnings, []);

    registerPackageInstance('example', '2');
    await setImmediate();
    t.equal(warnings.length, 1);
    const [level, message] = warnings[0];
    t.equal(level, 'WARN');
    t.ok(message.includes('example (1, 2)'));

    registerPackageInstance('example', '2');
    await setImmediate();
    t.equal(warnings.length, 1);
  } finally {
    console.warn = warn; // eslint-disable-line no-console
  }
  t.end();
});
