import tape from 'tape';
import {codeGenerator} from '../index.js';

tape('codeGenerator only exposes documented event functions', t => {
  const eventFns = Object.entries(codeGenerator.functions)
    .filter(([, target]) => typeof target === 'string' && target.startsWith('event.vega.'))
    .map(([name]) => name)
    .sort();

  t.deepEqual(eventFns, ['group', 'item', 'x', 'xy', 'y']);
  t.end();
});
