import tape from 'tape';
import {
  multiLineOffset, textLines, textMetrics, textValue
} from '../src/util/text.js';

const withWidth = run => {
  const previous = textMetrics.width;
  try {
    textMetrics.width = (_, value) => Array.from(value).length;
    run();
  } finally {
    textMetrics.width = previous;
  }
};

tape('text marks wrap only when enabled and a positive limit is set', t => {
  withWidth(() => {
    const item = {text: 'alpha beta gamma', limit: 10, lineWrap: true};
    t.deepEqual(textLines(item), ['alpha beta', 'gamma']);
    t.equal(textValue(item, 'alpha beta'), 'alpha beta', 'do not truncate an exact-width line');
    t.equal(multiLineOffset({...item, lineHeight: 14}), 14);
    t.equal(textLines({...item, lineWrap: false}), item.text);
    t.equal(textValue({...item, lineWrap: false}, 'alpha beta'), 'alpha be\u2026', 'legacy truncation unchanged');
    t.equal(textLines({...item, lineWrap: undefined}), item.text);
    t.equal(textLines({...item, limit: 0}), item.text);
    t.equal(textLines({...item, limit: undefined}), item.text);
    t.equal(textLines({...item, lineWrap: 1}), item.text, 'unsupported values do not enable wrapping');
  });
  t.end();
});

tape('text wrapping composes with explicit lines and preferred break characters', t => {
  withWidth(() => {
    const item = {limit: 5, lineWrap: true};
    t.deepEqual(textLines({...item, text: 'abc def||ghi jkl', lineBreak: '|'}),
      ['abc', 'def', '', 'ghi', 'jkl'], 'preserve explicit empty lines');
    t.deepEqual(textLines({...item, text: ['abc def', '', 'ghi jkl'], lineBreak: '|'}),
      ['abc', 'def', '', 'ghi', 'jkl']);
    t.deepEqual(textLines({...item, text: 'aa-bb-cc', lineWrap: '-'}), ['aa-', 'bb-cc']);
    const pattern = /[-/]/g;
    t.equal(textLines({...item, text: 'aa/bb-cc', lineWrap: pattern}), 'aa/bb-cc',
      'unsupported wrap values do not enable wrapping');
    t.deepEqual(textLines({...item, text: 'abcdefghijk'}), ['abcde', 'fghij', 'k']);
    t.deepEqual(textLines({...item, text: 123456789}), ['12345', '6789']);
    t.equal(textLines({...item, text: true}), 'true');
    t.equal(textLines({...item, text: '', limit: 0.5}), '');
    t.equal(textLines({...item, text: 'W', limit: 0.5}), '', 'no line fits');
    let calls = 0;
    const value = {toString() { ++calls; return 'bad'; }};
    t.equal(textLines({...item, text: value}), '');
    t.equal(textLines({...item, text: 'hello', lineWrap: value}), 'hello');
    t.equal(calls, 0, 'never coerce unsupported objects');
  });
  t.end();
});

tape('wrapping supports custom text widths without re-truncating lines', t => {
  const previous = textMetrics.width;
  const item = {text: 'alpha beta gamma', limit: 10, lineWrap: true};
  try {
    textMetrics.width = (mark, value) => Array.from(textValue(mark, value)).length;
    t.deepEqual(textLines(item), ['alpha beta', 'gamma']);
    let width;
    t.doesNotThrow(() => { width = textMetrics.width(item, 'alpha beta'); });
    t.equal(width, 10);
  } finally {
    textMetrics.width = previous;
  }
  t.end();
});
