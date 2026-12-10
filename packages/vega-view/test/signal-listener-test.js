import tape from 'tape';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';

tape('View removes all listeners for one signal without disturbing its dependents', t => {
  const view = new View(parse({
    signals: [
      {name: 'input', value: 0},
      {name: 'doubled', update: '2 * input'}
    ]
  }), {renderer: 'none'}).run();

  const seen = {input: [], doubled: []}, other = [];
  const shared = (name, value) => seen[name].push(value);
  const second = (_, value) => other.push(value);

  view.addSignalListener('input', shared)
    .addSignalListener('input', second)
    .addSignalListener('doubled', shared)
    .signal('input', 1).run();

  view.removeSignalListener('input', second).signal('input', 2).run();
  t.deepEqual(seen.input, [1, 2]);
  t.deepEqual(other, [1]);

  view.addSignalListener('input', second);
  t.equal(view.removeAllSignalListeners('input'), view);
  view.removeAllSignalListeners('input').signal('input', 3).run();
  t.deepEqual(seen.input, [1, 2]);
  t.deepEqual(other, [1]);
  t.deepEqual(seen.doubled, [2, 4, 6]);

  view.finalize();
  t.end();
});
