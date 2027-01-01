import tape from 'tape';
import * as text from '../src/util/text.js';

const {textLineWrap, textMetrics} = text;
const size = value => Array.from(value).length;

function withWidth(width, run) {
  const previous = textMetrics.width;
  try {
    textMetrics.width = width;
    run();
  } finally {
    textMetrics.width = previous;
  }
}

tape('textLineWrap prefers whitespace without dropping words', t => {
  withWidth((_, value) => size(value), () => {
    const item = Object.freeze({fontSize: 12, limit: 2});
    t.deepEqual(textLineWrap(item, 'alpha beta gamma', {limit: 10}),
      ['alpha beta', 'gamma'], 'exact widths fit');
    t.deepEqual(textLineWrap(item, '  alpha  beta gamma  ', {limit: 7}),
      ['alpha', 'beta', 'gamma'], 'whitespace between lines is omitted');
    t.deepEqual(textLineWrap(item, 'alpha beta', {limit: 20}), ['alpha beta']);
    t.deepEqual(textLineWrap(item, 'abcd'), ['ab', 'cd'], 'uses the item limit by default');
    t.deepEqual(textLineWrap(item, '', {limit: 5}), []);
  });
  t.end();
});

tape('textLineWrap can prefer other break characters', t => {
  withWidth((_, value) => size(value), () => {
    t.deepEqual(textLineWrap({}, 'aa-bb-cc', {limit: 5, breakOn: '-'}),
      ['aa-', 'bb-cc']);
    const pattern = /[-/]/g;
    pattern.lastIndex = 2;
    t.deepEqual(textLineWrap({}, 'aa/bb-cc', {limit: 5, breakOn: pattern}),
      ['aa/', 'bb-cc']);
    t.equal(pattern.lastIndex, 2, 'does not mutate the supplied expression');
  });
  t.end();
});

tape('textLineWrap bounds dense strings and avoids excessive measurements', t => {
  let calls = 0;
  withWidth((_, value) => { ++calls; return size(value); }, () => {
    const dense = '\u{1f600}'.repeat(4097);
    const lines = textLineWrap({}, dense, {limit: 64});
    t.equal(lines.join(''), dense, 'no code points lost or split');
    t.ok(lines.every(line => size(line) <= 64));
    t.ok(calls < 1024, 'sublinear measurements per line');

    calls = 0;
    t.deepEqual(textLineWrap({}, 'x'.repeat(100000), {limit: 20, maxLines: 2}),
      ['x'.repeat(20), 'x'.repeat(19) + '\u2026']);
    t.ok(calls < 80, 'does not measure the complete remaining string per line');
  });
  t.end();
});

tape('textLineWrap respects the final line limit and fits the ellipsis', t => {
  withWidth((_, value) => size(value), () => {
    t.deepEqual(textLineWrap({}, 'abc def ghi', {limit: 5, maxLines: 2}),
      ['abc', 'def\u2026']);
    t.deepEqual(textLineWrap({}, 'abcde', {limit: 5, maxLines: 1}), ['abcde']);
    t.deepEqual(textLineWrap({ellipsis: '...'}, 'abcdef', {limit: 2, maxLines: 1}),
      ['ab'], 'omit a marker that does not fit');
    t.deepEqual(textLineWrap({}, 'abcdef', {limit: 3, maxLines: 0}), []);
  });

  withWidth((_, value) => size(value) + (value.includes('\u2026') ? 1 : 0), () => {
    t.deepEqual(textLineWrap({}, 'abcdef', {limit: 3, maxLines: 1}), ['a\u2026'],
      'measures the final text with the ellipsis');
  });

  withWidth((_, value) => value === 'W' ? 4 : size(value), () => {
    t.deepEqual(textLineWrap({}, 'W', {limit: 1}), ['\u2026'],
      'stop at a character that cannot fit');
    t.deepEqual(textLineWrap({}, 'W', {limit: 0}), []);
    t.deepEqual(textLineWrap({}, 'W', {limit: 0.5}), [], 'no character or marker fits');
  });
  t.end();
});

tape('textLineWrap preserves shaped clusters and ligatures', t => {
  const ligature = '\u0644\u0627',
        family = '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}';
  withWidth((_, value) => Array.from(value.replaceAll(ligature, 'x'))
    .reduce((sum, c) => sum + (c === '\u0644' ? 2 : 1), 0), () => {
    t.deepEqual(textLineWrap({}, ligature, {limit: 1}), [ligature],
      'a shaped run can fit even when its first grapheme cannot');
    const words = Array(12).fill(ligature);
    t.deepEqual(textLineWrap({}, words.join(' '), {limit: 1}), words,
      'recover after a non-fitting first grapheme on every line');
  });
  withWidth((_, value) => value === family ? 2 : 2 * size(value), () => {
    t.deepEqual(textLineWrap({}, family + family, {limit: 2}), [family, family],
      'do not split a fitting joined emoji');
  });
  t.end();
});

tape('textLineWrap keeps actual canvas-shaped text intact', t => {
  const previous = textMetrics.width;
  const item = {font: 'sans-serif', fontSize: 20};
  const ligature = '\u0644\u0627';
  try {
    textMetrics.canvas(true);
    for (const value of [ligature, '\u0915\u094d\u0937',
      '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}']) {
      t.deepEqual(textLineWrap(item, value, {limit: textMetrics.width(item, value)}),
        [value]);
    }
    const larger = {...item, fontSize: 48};
    const limit = textMetrics.width(larger, ligature);
    t.deepEqual(textLineWrap(larger, ligature + ' ' + ligature, {limit}),
      [ligature, ligature], 'both words fit separately');
  } finally {
    textMetrics.width = previous;
  }
  t.end();
});

tape('textLineWrap uses font measurement in estimation and canvas modes', t => {
  const previous = textMetrics.width;
  const item = {font: 'sans-serif', fontSize: 12, fontWeight: 'bold'};
  const input = 'Vega text wraps by width';
  try {
    for (const canvas of [false, true]) {
      textMetrics.canvas(canvas);
      const limit = textMetrics.width(item, 'Vega text');
      const lines = textLineWrap(item, input, {limit});
      t.ok(lines.length > 1);
      t.ok(lines.every(line => textMetrics.width(item, line) <= limit));
      t.equal(lines.join(' '), input);
    }
  } finally {
    textMetrics.width = previous;
  }
  t.end();
});
