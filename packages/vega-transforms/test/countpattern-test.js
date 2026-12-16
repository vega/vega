import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, countpattern as CountPattern} from '../index.js';

tape('CountPattern removes obsolete words when text is edited', t => {
  const df = new Dataflow(),
        src = df.add(Collect),
        words = df.add(CountPattern, {field: field('text'), pulse: src}),
        out = df.add(Collect, {pulse: words}),
        row = {text: 'red blue'},
        counts = () => out.value.map(d => [d.text, d.count]);

  df.pulse(src, changeset().insert(row)).run();
  t.deepEqual(counts(), [['red', 1], ['blue', 1]]);

  df.pulse(src, changeset().modify(row, 'text', 'blue blue')).run();
  t.deepEqual(counts(), [['blue', 2]]);

  df.pulse(src, changeset().modify(row, 'text', '')).run();
  t.deepEqual(counts(), []);

  df.pulse(src, changeset().insert({text: 'red'})).run();
  t.deepEqual(counts(), [['red', 1]]);
  t.end();
});
