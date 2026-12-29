import tape from 'tape';
import {Dataflow, changeset} from 'vega-dataflow';
import {field} from 'vega-util';
import {collect as Collect, countpattern as CountPattern} from '../index.js';

tape('CountPattern counts string tokens and ignores non-string tuple values', t => {
  let calls = 0;
  const cb = () => (++calls, ['hit']);
  const df = new Dataflow(),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {field: field('text'), case: 'lower', pulse: c0}),
        out = df.add(Collect, {pulse: cp});

  df.pulse(c0, changeset().insert([
    {text: 'Alpha beta alpha'},
    {text: {match: cb, toLowerCase: cb, toUpperCase: cb}},
    {text: null}
  ])).run();

  t.equal(calls, 0, 'does not invoke string methods on non-string tuple values');
  const counts = Object.fromEntries(out.value.map(d => [d.text, d.count]));
  t.deepEqual(counts, {alpha: 2, beta: 1});
  t.end();
});

tape('CountPattern counts words that are names of built-in properties', t => {
  const df = new Dataflow(),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {field: field('text'), as: ['text', 'vega_test'], pulse: c0}),
        out = df.add(Collect, {pulse: cp});

  df.pulse(c0, changeset().insert([{text: 'constructor hasOwnProperty constructor'}])).run();

  t.deepEqual(out.value.map(d => [d.text, d.vega_test]), [['constructor', 2], ['hasOwnProperty', 1]]);
  t.notOk(Object.hasOwn(Object, 'vega_test'));
  t.notOk(Object.hasOwn(Object.prototype.hasOwnProperty, 'vega_test'));
  t.end();
});
