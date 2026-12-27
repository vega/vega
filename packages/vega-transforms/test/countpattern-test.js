import tape from 'tape';
import {field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, countpattern as CountPattern} from '../index.js';

// Build Collect -> CountPattern -> Collect over the 'text' field.
function setup(params) {
  const df = new Dataflow(),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {field: field('text'), ...params, pulse: c0}),
        out = df.add(Collect, {pulse: cp});
  return {df, c0, cp, out};
}

// Map output tuples to a {token: count} object.
function counts(tuples, as = ['text', 'count']) {
  const map = {};
  tuples.forEach(t => map[t[as[0]]] = t[as[1]]);
  return map;
}

const tokens = tuples => tuples.map(t => t.text).sort();

function run(params, texts) {
  const {df, c0, out} = setup(params);
  df.pulse(c0, changeset().insert(texts.map(text => ({text})))).run();
  return counts(out.value);
}

tape('CountPattern counts word tokens with the default pattern', t => {
  const {df, c0, out} = setup();

  df.pulse(c0, changeset().insert([
    {text: 'The fox and the dog\'s fox.'},
    {text: 'Say "hi", fox!'},
    {text: ''}
  ])).run();

  // the fallback pattern is [\w']+ : apostrophes stay inside tokens,
  // other punctuation separates tokens; case is preserved by default
  t.deepEqual(counts(out.value), {
    The: 1, the: 1, fox: 3, and: 1, 'dog\'s': 1, Say: 1, hi: 1
  });
  t.equal(out.value.length, 7);

  t.end();
});

tape('CountPattern uses a custom pattern', t => {
  t.deepEqual(
    run({pattern: '[a-z]{3,}'}, ['an ox and a cat', 'ate 42 figs, and']),
    {and: 2, cat: 1, ate: 1, figs: 1}
  );
  t.deepEqual(
    run({pattern: '\\d+'}, ['route 66 and route 9', 'no digits']),
    {66: 1, 9: 1}
  );
  t.end();
});

tape('CountPattern normalizes token case', t => {
  const texts = ['Fox fox FOX', 'dog'];
  t.deepEqual(run({case: 'lower'}, texts), {fox: 3, dog: 1});
  t.deepEqual(run({case: 'upper'}, texts), {FOX: 3, DOG: 1});
  t.deepEqual(run({case: 'mixed'}, texts), {Fox: 1, fox: 1, FOX: 1, dog: 1});
  t.end();
});

tape('CountPattern drops stopwords by case-insensitive full-word match', t => {
  const texts = ['The theory of a cat', 'and THE bat, A tad'];

  t.deepEqual(
    run({stopwords: '(the|a)'}, texts),
    {theory: 1, of: 1, cat: 1, and: 1, bat: 1, tad: 1},
    'stopwords match whole tokens regardless of case'
  );

  t.deepEqual(
    run({stopwords: '(the|a)', case: 'upper'}, texts),
    {THEORY: 1, OF: 1, CAT: 1, AND: 1, BAT: 1, TAD: 1},
    'lowercase stopwords also remove upper-cased tokens'
  );

  t.end();
});

tape('CountPattern writes to custom output fields', t => {
  const {df, c0, out} = setup({as: ['word', 'n']});

  df.pulse(c0, changeset().insert([{text: 'b a b'}])).run();

  t.deepEqual(counts(out.value, ['word', 'n']), {a: 1, b: 2});
  t.ok(out.value.every(d => !('text' in d) && !('count' in d)),
    'default output fields are not written');

  t.end();
});

tape('CountPattern updates counts incrementally', t => {
  const data = [
    {text: 'red green red'},
    {text: 'blue'}
  ];
  const {df, c0, cp, out} = setup();

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(counts(out.value), {red: 2, green: 1, blue: 1});

  // -- adding text increments existing tokens and creates new ones
  df.pulse(c0, changeset().insert({text: 'green yellow'})).run();
  t.deepEqual(counts(out.value), {red: 2, green: 2, blue: 1, yellow: 1});
  t.deepEqual(tokens(cp.pulse.mod), ['green'], 'changed count is a mod');
  t.ok(cp.pulse.modified('count'), 'output pulse flags the count field');

  // -- removing text decrements counts, removing tokens that reach zero
  df.pulse(c0, changeset().remove(data[0])).run();
  t.deepEqual(counts(out.value), {green: 1, blue: 1, yellow: 1});
  t.deepEqual(tokens(cp.pulse.rem), ['red'], 'removed token is a rem');

  // -- a token that dropped to zero is counted again
  df.pulse(c0, changeset().insert({text: 'red'})).run();
  t.deepEqual(counts(out.value), {red: 1, green: 1, blue: 1, yellow: 1});

  // -- modifying a non-text field leaves counts untouched
  df.pulse(c0, changeset().modify(data[1], 'other', 1)).run();
  t.deepEqual(counts(out.value), {red: 1, green: 1, blue: 1, yellow: 1});

  t.end();
});

tape('CountPattern counts tokens admitted by fewer stopwords or a broader pattern', t => {
  const df = new Dataflow(),
        stop = df.add('(fox)'),
        pattern = df.add('[a-z]+'),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {
          field: field('text'), stopwords: stop, pattern: pattern, pulse: c0
        }),
        out = df.add(Collect, {pulse: cp});

  df.pulse(c0, changeset().insert([
    {text: 'fox and fox at 9'},
    {text: 'and 66'}
  ])).run();
  t.deepEqual(counts(out.value), {and: 2, at: 1});

  // -- stopword removed: newly admitted tokens are counted, existing
  // counts are not accumulated
  df.update(stop, '').run();
  t.deepEqual(counts(out.value), {fox: 2, and: 2, at: 1});

  // -- broader pattern: newly matched tokens are counted, existing
  // counts are not accumulated
  df.update(pattern, '[a-z0-9]+').run();
  t.deepEqual(counts(out.value), {fox: 2, and: 2, at: 1, 9: 1, 66: 1});

  t.end();
});

tape('CountPattern counts tokens added by text edits or a text field change', t => {
  const data = [
    {text: 'red green', body: 'red green red green'},
    {text: 'blue', body: 'blue'}
  ];
  const df = new Dataflow(),
        fname = df.add('text'),
        fop = df.add(_ => field(_.name), {name: fname}),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {field: fop, pulse: c0}),
        out = df.add(Collect, {pulse: cp});

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(counts(out.value), {red: 1, green: 1, blue: 1});

  // -- tokens added by a text edit are counted without double counting
  df.pulse(c0, changeset().modify(data[1], 'text', 'blue red')).run();
  t.deepEqual(counts(out.value), {red: 2, green: 1, blue: 1});

  // -- a different field accessor counts the new field's tokens
  df.update(fname, 'body').run();
  t.deepEqual(counts(out.value), {red: 2, green: 2, blue: 1});

  df.pulse(c0, changeset().modify(data[1], 'body', 'blue red')).run();
  t.deepEqual(counts(out.value), {red: 3, green: 2, blue: 1});

  t.end();
});

// Known bug: a recount after a stopwords change keeps the output tuples of newly stopped tokens. Remove {todo: true} once fixed.
tape('CountPattern drops tokens that become stopwords', {todo: true}, t => {
  const df = new Dataflow(),
        stop = df.add('(the|a)'),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {field: field('text'), stopwords: stop, pulse: c0}),
        out = df.add(Collect, {pulse: cp});

  df.pulse(c0, changeset().insert([{text: 'The fox and the dog'}])).run();
  t.deepEqual(counts(out.value), {fox: 1, and: 1, dog: 1});

  df.update(stop, '(fox)').run();
  t.deepEqual(counts(out.value), {The: 1, the: 1, and: 1, dog: 1});

  t.end();
});

// Known bug: a recount after a text edit keeps the output tuples of tokens no longer in any text. Remove {todo: true} once fixed.
tape('CountPattern drops tokens removed by a text edit', {todo: true}, t => {
  const data = [{text: 'red green'}, {text: 'blue'}];
  const {df, c0, out} = setup();

  df.pulse(c0, changeset().insert(data)).run();
  t.deepEqual(counts(out.value), {red: 1, green: 1, blue: 1});

  df.pulse(c0, changeset().modify(data[1], 'text', 'red')).run();
  t.deepEqual(counts(out.value), {red: 2, green: 1});

  t.end();
});

// Known bug: changing the case parameter does not trigger a recount. Remove {todo: true} once fixed.
tape('CountPattern recounts when the case parameter changes', {todo: true}, t => {
  const df = new Dataflow(),
        tcase = df.add('mixed'),
        c0 = df.add(Collect),
        cp = df.add(CountPattern, {field: field('text'), case: tcase, pulse: c0}),
        out = df.add(Collect, {pulse: cp});

  df.pulse(c0, changeset().insert([{text: 'The the'}])).run();
  t.deepEqual(counts(out.value), {The: 1, the: 1});

  df.update(tcase, 'lower').run();
  t.deepEqual(counts(out.value), {the: 2});

  t.end();
});
